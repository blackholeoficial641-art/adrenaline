from ..extensions import db

user_sports = db.Table(
    "user_sports",
    db.Column("user_id", db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    db.Column("sport_id", db.Integer, db.ForeignKey("sports.id", ondelete="CASCADE"), primary_key=True),
)

location_sports = db.Table(
    "location_sports",
    db.Column("location_id", db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), primary_key=True),
    db.Column("sport_id", db.Integer, db.ForeignKey("sports.id", ondelete="CASCADE"), primary_key=True),
)

sport_categories = db.Table(
    "sport_categories",
    db.Column("sport_id", db.Integer, db.ForeignKey("sports.id", ondelete="CASCADE"), primary_key=True),
    db.Column("category_id", db.Integer, db.ForeignKey("categories.id", ondelete="CASCADE"), primary_key=True),
)


class Category(db.Model):
    __tablename__ = "categories"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(60), nullable=False, unique=True)
    slug = db.Column(db.String(60), nullable=False, unique=True)
    icon = db.Column(db.String(16))
    description = db.Column(db.String(255))
    sports = db.relationship("Sport", secondary=sport_categories, back_populates="categories", order_by="Sport.name")


class Sport(db.Model):
    """Atributos environment/focus/modality/intensity alimentam o quiz (regras simples e transparentes)."""

    __tablename__ = "sports"
    ENVIRONMENTS = ("water", "land", "air")
    FOCUSES = ("speed", "technique", "balanced")
    MODALITIES = ("individual", "group", "both")
    DIFFICULTIES = ("easy", "medium", "hard")

    id = db.Column(db.Integer, primary_key=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id"), nullable=False, index=True)
    name = db.Column(db.String(80), nullable=False, unique=True)
    slug = db.Column(db.String(80), nullable=False, unique=True)
    description = db.Column(db.Text)
    image_url = db.Column(db.String(255))
    difficulty = db.Column(db.String(20), nullable=False, default="medium")
    intensity = db.Column(db.SmallInteger, nullable=False, default=3)
    environment = db.Column(db.String(20), nullable=False, default="land")
    focus = db.Column(db.String(20), nullable=False, default="balanced")
    modality = db.Column(db.String(20), nullable=False, default="both")
    is_featured = db.Column(db.Boolean, nullable=False, default=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    category = db.relationship("Category", foreign_keys=[category_id])
    categories = db.relationship("Category", secondary=sport_categories, back_populates="sports",
                                order_by="Category.name", lazy="selectin")
