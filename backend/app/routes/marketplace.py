import secrets
from decimal import Decimal

from flask import Blueprint, jsonify, request
from flask_jwt_extended import current_user
from sqlalchemy import or_

from ..errors import ApiError
from ..extensions import db
from ..models import Product, ProductOrder, ProductOrderItem, Role
from ..utils.auth import login_required
from ..utils.validation import Validator

bp = Blueprint("marketplace", __name__, url_prefix="/api/marketplace")


def product_dict(product):
    return {
        "id": product.id,
        "name": product.name,
        "description": product.description,
        "category": product.category,
        "price": float(product.price),
        "image_url": product.image_url,
        "stock": product.stock,
        "seller": product.company.name,
    }


@bp.get("/products")
def list_products():
    query = Product.query.filter_by(is_active=True)
    category = (request.args.get("category") or "").strip()[:80]
    term = (request.args.get("q") or "").strip()[:100]
    if category:
        query = query.filter(Product.category == category)
    if term:
        pattern = f"%{term}%"
        query = query.filter(or_(Product.name.ilike(pattern), Product.description.ilike(pattern),
                                 Product.category.ilike(pattern)))
    return jsonify({"items": [product_dict(p) for p in query.order_by(Product.category, Product.name).all()],
                    "demo": True})


@bp.post("/orders")
@login_required
def create_demo_order():
    if current_user.role != Role.USER:
        raise ApiError(403, "forbidden", "Apenas contas de usuário podem comprar no marketplace.")
    payload = request.get_json(silent=True)
    v = Validator(payload)
    method = v.choice("payment_method", ("PIX", "BOLETO", "CARD"))
    raw_items = payload.get("items") if isinstance(payload, dict) else None
    if raw_items is None:
        v.errors["items"] = "Escolha ao menos um produto."
    parsed = {}
    if raw_items is not None:
        if not isinstance(raw_items, list) or not raw_items or len(raw_items) > 20:
            v.errors["items"] = "Escolha de 1 a 20 produtos."
        else:
            for item in raw_items:
                if not isinstance(item, dict):
                    v.errors["items"] = "Lista de produtos inválida."
                    break
                try:
                    product_id, quantity = int(item.get("product_id")), int(item.get("quantity"))
                    if product_id < 1 or quantity < 1 or quantity > 20:
                        raise ValueError
                    parsed[product_id] = parsed.get(product_id, 0) + quantity
                    if parsed[product_id] > 20:
                        raise ValueError
                except (TypeError, ValueError):
                    v.errors["items"] = "IDs ou quantidades inválidos."
                    break
    v.raise_if_errors()

    products = (Product.query.filter(Product.id.in_(parsed), Product.is_active.is_(True))
                .order_by(Product.id).with_for_update().all())
    if len(products) != len(parsed):
        raise ApiError(404, "product_not_found", "Um dos produtos não está mais disponível.")
    for product in products:
        if product.stock < parsed[product.id]:
            raise ApiError(409, "insufficient_stock", f"Estoque insuficiente para {product.name}.")

    total = sum((Decimal(product.price) * parsed[product.id] for product in products), Decimal("0.00"))
    order = ProductOrder(code="MP" + secrets.token_hex(5).upper(), user_id=current_user.id,
                         payment_method=method, total_price=total.quantize(Decimal("0.01")),
                         status="SIMULATED_PAID")
    for product in products:
        quantity = parsed[product.id]
        order.items.append(ProductOrderItem(product=product, quantity=quantity, unit_price=product.price))
        product.stock -= quantity
    db.session.add(order)
    db.session.commit()
    return jsonify({
        "code": order.code,
        "status": order.status,
        "payment_method": order.payment_method,
        "total_price": float(order.total_price),
        "items": [{"name": item.product.name, "quantity": item.quantity,
                   "unit_price": float(item.unit_price)} for item in order.items],
        "message": "Compra simulada para demonstração. Nenhuma cobrança real foi feita.",
    }), 201
