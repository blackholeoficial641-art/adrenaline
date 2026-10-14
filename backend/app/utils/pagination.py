from flask import request


def paginate(query, default_per_page=12, max_per_page=100):
    try:
        page = max(int(request.args.get("page", 1)), 1)
        per_page = min(max(int(request.args.get("per_page", default_per_page)), 1), max_per_page)
    except ValueError:
        page, per_page = 1, default_per_page
    if isinstance(query, list):
        total = len(query)
        items = query[(page - 1) * per_page:page * per_page]
        pages = max((total + per_page - 1) // per_page, 1)
        return items, {"page": page, "per_page": per_page, "total": total, "pages": pages}
    total = query.order_by(None).count()
    items = query.limit(per_page).offset((page - 1) * per_page).all()
    pages = max((total + per_page - 1) // per_page, 1)
    return items, {"page": page, "per_page": per_page, "total": total, "pages": pages}
