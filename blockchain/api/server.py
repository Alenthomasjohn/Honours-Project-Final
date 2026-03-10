# blockchain/api/server.py

from fastapi import FastAPI, HTTPException, Body, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import uvicorn
import sys
import os

# Database dependencies
from sqlalchemy.orm import Session
import bcrypt

# Add parent directory to path so we can import blockchain packages
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from blockchain.core.blockchain import Blockchain
from blockchain.core.transaction import Transaction, TransactionType, TransactionInput, TransactionOutput
from blockchain.consensus.poa import ProofOfAuthority
from blockchain.crypto.keys import generate_validator_keys
from blockchain.db.database import get_db, SessionLocal, engine, Base
from blockchain.db.models import User

# Initialize database tables
Base.metadata.create_all(bind=engine)

# --- Pydantic Models for API Requests ---
class RegisterRequest(BaseModel):
    username: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

class CreateChainRequest(BaseModel):
    username: str
    chain_name: str

class InviteRequest(BaseModel):
    chain_id: str
    target_username: str

class TransactionRequest(BaseModel):
    chain_id: str
    sender: str
    recipient: str
    amount: float
    private_key: str

class PermissionRequest(BaseModel):
    chain_id: str
    sender: str
    target: str
    level: int
    private_key: str

class DataStoreRequest(BaseModel):
    chain_id: str
    sender: str
    data_id: str
    content: str
    security_level: int
    private_key: str

# --- App Setup ---
app = FastAPI(title="Multi-Chain Permissioned Blockchain API", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def health_check():
    return {"status": "healthy"}

# Global Multi-Chain Store: Maps Chain ID to Blockchain Instance
chains_db: Dict[str, Blockchain] = {}

# --- Helper Functions ---
def get_chain(chain_id: str) -> Blockchain:
    if chain_id not in chains_db:
        # Check if it exists in DB to auto-recover after backend restart
        db = SessionLocal()
        users = db.query(User).all()
        owner = next((u for u in users if chain_id in u.owned_chains), None)
        db.close()

        if owner:
            admin_key = {
                'address': owner.wallet_address,
                'pub_key': '', 
                'private_key': owner.private_key,
                'name': f"{owner.username}_admin"
            }
            consensus = ProofOfAuthority(config={'authorities': [owner.wallet_address]})
            new_chain = Blockchain(
                chain_id=chain_id,
                consensus_mechanism=consensus,
                genesis_validators=[admin_key],
                permission_levels=5,
                creator_address=owner.wallet_address,
                level_names=["Unclassified", "Restricted", "Confidential", "Secret", "Top Secret"]
            )
            admin_state = new_chain.state.get_account(owner.wallet_address)
            admin_state.balance = 1000000.0
            chains_db[chain_id] = new_chain
        else:
            raise HTTPException(status_code=404, detail=f"Chain '{chain_id}' not found")

    return chains_db[chain_id]

def verify_password(plain_password, hashed_password):
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

def get_password_hash(password):
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

# --- Authentication Endpoints ---

@app.post("/auth/register")
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    # Check if user exists
    existing = db.query(User).filter(User.username == req.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    # Generate crypto wallet for this user
    wallet = generate_validator_keys(1)[0]
    
    # Save user to Postgres
    new_user = User(
        username=req.username,
        password_hash=get_password_hash(req.password),
        wallet_address=wallet['address'],
        private_key=wallet['private_key'],
        owned_chains=[]
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return {"status": "registered", "username": new_user.username, "wallet_address": new_user.wallet_address}

@app.post("/auth/login")
def login_user(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username.ilike(req.username.strip())).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    return {
        "status": "authenticated",
        "username": user.username,
        "wallet_address": user.wallet_address,
        "private_key": user.private_key, # Again, just for demo
        "owned_chains": user.owned_chains
    }

@app.get("/user/address/{target_username}")
def get_user_address(target_username: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username.ilike(target_username.strip())).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found in directory")
    
    return {"status": "success", "username": user.username, "wallet_address": user.wallet_address}

# --- Multi-Chain Endpoints ---

@app.post("/chain/create")
def create_chain(req: CreateChainRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username.ilike(req.username.strip())).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Generate Genesis Admin Validator Key from user's wallet
    admin_key = {
        'address': user.wallet_address,
        'pub_key': '', 
        'private_key': user.private_key,
        'name': f"{req.username}_admin"
    }

    # Since `generate_validator_keys` returns full keys, we re-derive the public key, 
    # but for this demo, we can just cheat and regenerate a specific validator for the chain
    # if the blockchain expects specific formats. Let's just use the user's config as genesis.
    
    consensus = ProofOfAuthority(config={'authorities': [user.wallet_address]})
    
    chain_id = req.chain_name.lower().replace(" ", "-")
    if chain_id in chains_db:
        raise HTTPException(status_code=400, detail="Chain name already exists")
    
    new_chain = Blockchain(
        chain_id=chain_id,
        consensus_mechanism=consensus,
        genesis_validators=[admin_key],  # Pass standard format expected by Blockchain
        permission_levels=5,
        creator_address=user.wallet_address,
        level_names=["Unclassified", "Restricted", "Confidential", "Secret", "Top Secret"]
    )
    
    # Store in memory mapping
    chains_db[chain_id] = new_chain
    
    # Update Postgres user record if not already present
    chains = list(user.owned_chains)
    if chain_id not in chains:
        chains.append(chain_id)
        user.owned_chains = chains
        db.commit()
    
    return {"status": "created", "chain_id": chain_id, "admin": user.wallet_address}

@app.post("/chain/invite")
def invite_to_chain(req: InviteRequest, db: Session = Depends(get_db)):
    """
    Invites `.target_username` to the specified `.chain_id` network 
    so it appears in their UI dropdown.
    """
    # 1. Verify the chain exists
    get_chain(req.chain_id)
    
    # 2. Find the target user in the database
    target_user = db.query(User).filter(User.username.ilike(req.target_username.strip())).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # 3. Add to their owned chains
    chains = list(target_user.owned_chains)
    if req.chain_id in chains:
        raise HTTPException(status_code=400, detail="User is already in this network")
        
    chains.append(req.chain_id)
    target_user.owned_chains = chains
    db.commit()
    
    return {"status": "invited", "chain_id": req.chain_id, "target_username": req.target_username}


@app.get("/chain/info")
def get_chain_info(chain_id: str):
    chain = get_chain(chain_id)
    return chain.get_chain_info()

@app.get("/account/balance")
def get_balance(chain_id: str, address: str):
    chain = get_chain(chain_id)
    account = chain.state.get_account(address)
    return {"chain_id": chain_id, "address": address, "balance": account.balance}

@app.get("/chain/blocks")
def get_blocks(chain_id: str, limit: int = 10):
    chain = get_chain(chain_id)
    blocks = [b.to_dict() for b in chain.blocks[-limit:]]
    return blocks

@app.get("/permissions/user/{address}")
def get_user_level(chain_id: str, address: str):
    chain = get_chain(chain_id)
    level = chain.get_user_permission_level(address)
    return {"chain_id": chain_id, "address": address, "level": level}

@app.post("/transaction/transfer")
def send_transfer(tx: TransactionRequest):
    chain = get_chain(tx.chain_id)
    account = chain.state.get_account(tx.sender)
    
    new_tx = Transaction(
        tx_type=TransactionType.TRANSFER,
        sender=tx.sender,
        inputs=[TransactionInput(from_address=tx.sender, amount=tx.amount)],
        outputs=[TransactionOutput(to_address=tx.recipient, amount=tx.amount)],
        nonce=account.nonce,
        timestamp=None
    )
    new_tx.sign(tx.private_key)
    
    success = chain.add_transaction(new_tx)
    if not success:
        raise HTTPException(status_code=400, detail="Transaction rejected")
    
    return {"status": "submitted", "hash": new_tx.hash()}

@app.post("/permissions/promote")
def promote_user(req: PermissionRequest):
    chain = get_chain(req.chain_id)
    account = chain.state.get_account(req.sender)
    from blockchain.core.transaction import PermissionTransaction
    
    tx = PermissionTransaction(
        sender=req.sender,
        target_address=req.target,
        action="set_level",
        level=req.level,
        nonce=account.nonce
    )
    tx.sign(req.private_key)
    
    success = chain.add_transaction(tx)
    if not success:
        raise HTTPException(status_code=400, detail="Promotion rejected")
    
    return {"status": "submitted", "hash": tx.hash()}

@app.post("/data/store")
def store_intel(req: DataStoreRequest):
    chain = get_chain(req.chain_id)
    success = chain.store_data(
        data_id=req.data_id,
        content=req.content,
        security_level=req.security_level,
        owner_address=req.sender
    )
    if not success:
        raise HTTPException(status_code=403, detail="Insufficient clearance")
    return {"status": "stored", "id": req.data_id}

@app.get("/data/access/{data_id}")
def read_intel(chain_id: str, data_id: str, user_address: str):
    chain = get_chain(chain_id)
    content = chain.access_data(user_address, data_id)
    if content is None:
        raise HTTPException(status_code=403, detail="ACCESS DENIED")
    return {"status": "granted", "content": content}

@app.get("/data/accessible")
def list_accessible_intel(chain_id: str, user_address: str):
    chain = get_chain(chain_id)
    data_list = chain.get_accessible_data(user_address)
    
    # Map DataItem to dict with expected keys
    formatted_data = []
    for item in data_list:
        intel_dict = item.to_dict()
        intel_dict['id'] = intel_dict.pop('data_id')
        formatted_data.append(intel_dict)
        
    return {"status": "success", "data": formatted_data}

@app.post("/mine")
def force_mine(chain_id: str, validator_address: str, private_key: str):
    chain = get_chain(chain_id)
    block = chain.propose_block(validator_address, private_key)
    if block:
        chain.add_block(block)
        return {"status": "mined", "block_height": block.height, "tx_count": len(block.transactions)}
    return {"status": "skipped", "reason": "no transactions or invalid state"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)