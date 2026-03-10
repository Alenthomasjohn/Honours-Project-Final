from sqlalchemy import Column, Integer, String, JSON
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    wallet_address = Column(String, unique=True, index=True, nullable=False)
    private_key = Column(String, nullable=False)  # Encrypted/Hashed in production, plaintext for demo
    
    # Store list of chain IDs this user has created/owns
    owned_chains = Column(JSON, default=[])
