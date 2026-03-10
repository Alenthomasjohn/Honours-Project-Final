import React, { useState, useEffect } from 'react';
import { api } from './api';
import './App.css';
import {
  ShieldCheck,
  Wifi,
  WifiOff,
  LayoutDashboard,
  Send,
  UserPlus,
  FileLock2,
  Pickaxe,
  Server,
  Layers,
  Cpu,
  Clock,
  Box,
  Fingerprint,
  LogOut,
  Plus,
  Users
} from 'lucide-react';

function App() {
  const [chainInfo, setChainInfo] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');

  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [authInput, setAuthInput] = useState({ username: '', password: '' });

  // User Data State
  const [userCredentials, setUserCredentials] = useState({
    username: '', address: '', privateKey: '', ownedChains: []
  });

  // Multi-Chain State
  const [activeChain, setActiveChain] = useState(null);
  const [newChainName, setNewChainName] = useState('');
  const [inviteUsername, setInviteUsername] = useState('');
  const [balance, setBalance] = useState(0);
  const [userLevel, setUserLevel] = useState(1);
  const [intelList, setIntelList] = useState([]);
  const [decryptedIntel, setDecryptedIntel] = useState(null);
  const [lookupUsername, setLookupUsername] = useState('');
  const [lookupResult, setLookupResult] = useState(null);

  // Form Input States
  const [formData, setFormData] = useState({
    recipient: '', amount: 0,
    target: '', level: 1,
    dataId: '', content: ''
  });

  // Fetch Data Loop - Depends on activeChain
  const fetchData = async () => {
    if (!activeChain) return;
    try {
      const infoRes = await api.getInfo(activeChain);
      const blocksRes = await api.getBlocks(activeChain);
      setChainInfo(infoRes.data);
      setBlocks(blocksRes.data.reverse()); // Show newest first

      if (userCredentials.address) {
        const balRes = await api.getBalance(activeChain, userCredentials.address);
        setBalance(balRes.data.balance || 0);

        const lvlRes = await api.getUserLevel(activeChain, userCredentials.address);
        setUserLevel(lvlRes.data.level || 1);

        const intelRes = await api.getAccessibleData(activeChain, userCredentials.address);
        setIntelList(intelRes.data.data || []);
      }
    } catch (err) {
      console.error("API Error fetching chain data:", err);
      // If we switch to a new chain, reset state until loaded
      setChainInfo(null);
      setBlocks([]);
      setBalance(0);
      setIntelList([]);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000); // Refresh every 3s
    return () => clearInterval(interval);
  }, [activeChain]);

  // Auth Handlers
  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLoginMode) {
        const res = await api.login(authInput.username, authInput.password);
        setUserCredentials({
          username: res.data.username,
          address: res.data.wallet_address,
          privateKey: res.data.private_key,
          ownedChains: res.data.owned_chains
        });
        if (res.data.owned_chains.length > 0) {
          setActiveChain(res.data.owned_chains[0]);
        }
      } else {
        const res = await api.register(authInput.username, authInput.password);
        alert(`Registered successfully! Your wallet address is ${res.data.wallet_address}. Please login.`);
        setIsLoginMode(true);
        setAuthInput({ username: '', password: '' });
      }
      if (isLoginMode) setIsAuthenticated(true);
    } catch (err) {
      alert("Authentication Failed: " + (err.response?.data?.detail || err.message));
    }
    setLoading(false);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserCredentials({ username: '', address: '', privateKey: '', ownedChains: [] });
    setAuthInput({ username: '', password: '' });
    setActiveChain(null);
    setChainInfo(null);
    setBlocks([]);
    setActiveTab('dashboard');
    setFormData({ recipient: '', amount: 0, target: '', level: '1', dataId: '', content: '' });
    setInviteUsername('');
    setLookupUsername('');
    setLookupResult('');
    setIntelList([]);
    setDecryptedIntel(null);
    setBalance(0);
    setUserLevel(1);
  };

  const handleCreateChain = async () => {
    if (!newChainName) return;
    setLoading(true);
    try {
      const res = await api.createChain(userCredentials.username, newChainName);
      alert(`Chain '${res.data.chain_id}' created successfully!`);

      // Re-login to fetch updated chain list
      const loginRes = await api.login(authInput.username, authInput.password);
      setUserCredentials(prev => ({ ...prev, ownedChains: loginRes.data.owned_chains }));
      if (!activeChain) {
        setActiveChain(res.data.chain_id);
      }
      setNewChainName('');
    } catch (err) {
      alert("Creation Failed: " + (err.response?.data?.detail || err.message));
    }
    setLoading(false);
  }

  const handleInvite = async () => {
    if (!inviteUsername || !activeChain) return;
    setLoading(true);
    try {
      await api.inviteUser(activeChain, inviteUsername);
      alert(`User '${inviteUsername}' successfully invited to ${activeChain}!`);
      setInviteUsername('');
    } catch (err) {
      alert("Invite Failed: " + (err.response?.data?.detail || err.message));
    }
    setLoading(false);
  }

  const handleLookup = async () => {
    if (!lookupUsername) return;
    try {
      setLoading(true);
      const res = await api.getAddressByUsername(lookupUsername);
      setLookupResult(res.data.wallet_address);
    } catch (err) {
      setLookupResult("User not found in directory.");
    }
    setLoading(false);
  }

  const handleReadIntel = async (dataId) => {
    try {
      setLoading(true);
      const res = await api.readData(activeChain, dataId, userCredentials.address);
      setDecryptedIntel({ id: dataId, content: res.data.content });
    } catch (err) {
      alert("Access Denied: " + (err.response?.data?.detail || err.message));
    }
    setLoading(false);
  };

  // Blockchain Action Handlers
  const handleMine = async () => {
    if (!activeChain) return alert("Select a chain first!");
    setLoading(true);
    try {
      await api.mineBlock(activeChain, userCredentials.address, userCredentials.privateKey);
      await fetchData();
    } catch (err) {
      alert("Mining Failed: " + (err.response?.data?.detail || err.message));
    }
    setLoading(false);
  };

  const handleSubmit = async (type) => {
    if (!activeChain) return alert("Select a chain first!");
    setLoading(true);
    try {
      const { address, privateKey } = userCredentials;

      if (type === 'transfer') {
        await api.sendTransaction(activeChain, address, formData.recipient, parseFloat(formData.amount), privateKey);
      } else if (type === 'promote') {
        await api.promoteUser(activeChain, address, formData.target, parseInt(formData.level), privateKey);
      } else if (type === 'store') {
        await api.storeData(activeChain, address, formData.dataId, formData.content, parseInt(formData.level), privateKey);
      }
      alert("Transaction Submitted!");
      setFormData({ ...formData, recipient: '', amount: 0, target: '', dataId: '', content: '' });
    } catch (err) {
      alert("Error: " + (err.response?.data?.detail || err.message));
    }
    setLoading(false);
  };

  // Render Login Screen if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="login-overlay">
        <div className="login-card">
          <div className="login-icon-wrapper">
            <Fingerprint size={48} />
          </div>
          <h2>{isLoginMode ? 'Officer Authentication' : 'Register New Officer'}</h2>
          <p>{isLoginMode ? 'Enter your credentials to access the terminal.' : 'Create an account to generate a cryptographic identity.'}</p>

          <form className="login-form" onSubmit={handleAuth}>
            <div className="form-group">
              <label>Username</label>
              <input
                className="form-input"
                placeholder="system_admin"
                value={authInput.username}
                onChange={e => setAuthInput({ ...authInput, username: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input
                className="form-input"
                type="password"
                placeholder="••••••••••••••••"
                value={authInput.password}
                onChange={e => setAuthInput({ ...authInput, password: e.target.value })}
              />
            </div>
            <button type="submit" className="submit-btn" style={{ marginTop: '8px' }} disabled={loading}>
              {loading ? <Clock className="spinner" size={20} /> : <ShieldCheck size={20} />}
              {isLoginMode ? 'LOGIN' : 'REGISTER'}
            </button>
          </form>

          <button
            className="user-logout"
            style={{ marginTop: '24px', opacity: 0.7 }}
            onClick={() => {
              setIsLoginMode(!isLoginMode);
              setAuthInput({ username: '', password: '' });
            }}>
            {isLoginMode ? "Need an identity? Register here." : "Already have an identity? Login here."}
          </button>
        </div>
      </div>
    );
  }

  // Main Authenticated Dashboard
  return (
    <div className="app-container">
      <header className="header">
        <h1><ShieldCheck size={28} /> Military Console</h1>

        {/* Network Selector */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
          {userCredentials.ownedChains.length > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)' }}>
              <Server size={16} color="var(--accent-cyan)" />
              <select
                className="form-input"
                style={{ background: 'transparent', border: 'none', padding: 0, height: 'auto', minHeight: '0', width: 'auto', color: 'var(--text-main)', cursor: 'pointer', fontFamily: 'JetBrains Mono' }}
                value={activeChain || userCredentials.ownedChains[0]}
                onChange={(e) => setActiveChain(e.target.value)}
              >
                {userCredentials.ownedChains.map((chain, idx) => (
                  <option key={idx} value={chain} style={{ background: '#0b0f19' }}>{chain}</option>
                ))}
              </select>
            </div>
          ) : (
            <span style={{ color: 'var(--accent-warning)', fontSize: '0.9rem' }}>No Active Networks</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div className="user-profile">
            <div className="user-avatar">
              <UserPlus size={16} />
            </div>
            <div className="user-info">
              <span className="user-address">
                {userCredentials.username}
              </span>
              <button className="user-logout" onClick={handleLogout}>
                <LogOut size={10} style={{ display: 'inline', marginRight: '4px' }} /> Disconnect
              </button>
            </div>
          </div>

          <div className="status-badge">
            <div className={`status-indicator ${chainInfo ? "online" : "offline"}`}></div>
            <span className={`status-text ${chainInfo ? "online" : "offline"}`}>
              {chainInfo ? "ONLINE" : (activeChain ? "CONNECTING..." : "NO NETWORK")}
            </span>
            {chainInfo ? <Wifi size={16} className="status-text online" /> : <WifiOff size={16} className="status-text offline" />}
          </div>
        </div>
      </header>

      <div className="main-layout">
        {/* Sidebar */}
        <nav className="sidebar">
          <button onClick={() => setActiveTab('dashboard')} className={`nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}>
            <LayoutDashboard size={20} /> Dashboard
          </button>
          <button onClick={() => setActiveTab('transfer')} className={`nav-btn ${activeTab === 'transfer' ? 'active' : ''}`} disabled={!activeChain}>
            <Send size={20} /> Transfer Funds
          </button>
          <button onClick={() => setActiveTab('permissions')} className={`nav-btn ${activeTab === 'permissions' ? 'active' : ''}`} disabled={!activeChain}>
            <UserPlus size={20} /> Permissions
          </button>
          <button onClick={() => setActiveTab('intel')} className={`nav-btn ${activeTab === 'intel' ? 'active' : ''}`} disabled={!activeChain}>
            <FileLock2 size={20} /> Classified Intel
          </button>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', margin: '16px 0', paddingTop: '16px' }}>
            <div className="form-group" style={{ marginBottom: '8px' }}>
              <input
                className="form-input"
                placeholder="New Operation Name..."
                style={{ fontSize: '0.85rem', padding: '8px 12px' }}
                value={newChainName}
                onChange={e => setNewChainName(e.target.value)}
              />
            </div>
            <button className="nav-btn" onClick={handleCreateChain} disabled={loading || !newChainName} style={{ color: 'var(--accent-cyan)', background: 'rgba(0, 240, 255, 0.05)' }}>
              {loading ? <Clock className="spinner" size={20} /> : <Plus size={20} />}
              Deploy Network
            </button>
          </div>

          {activeChain && (
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', margin: '16px 0', paddingTop: '16px' }}>
              <div className="form-group" style={{ marginBottom: '8px' }}>
                <input
                  className="form-input"
                  placeholder="Invite Username..."
                  style={{ fontSize: '0.85rem', padding: '8px 12px' }}
                  value={inviteUsername}
                  onChange={e => setInviteUsername(e.target.value)}
                />
              </div>
              <button className="nav-btn" onClick={handleInvite} disabled={loading || !inviteUsername} style={{ color: 'var(--accent-cyan)', background: 'rgba(0, 240, 255, 0.05)' }}>
                {loading ? <Clock className="spinner" size={20} /> : <UserPlus size={20} />}
                Invite to Network
              </button>
            </div>
          )}

          <div className="invite-section" style={{ marginTop: '24px', padding: '16px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <h3 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={16} /> Wallet Directory
            </h3>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
              <input
                className="form-input"
                placeholder="Username lookup..."
                value={lookupUsername}
                onChange={e => setLookupUsername(e.target.value)}
                style={{ flex: 1, padding: '8px', fontSize: '0.85rem' }}
              />
              <button
                className="submit-btn"
                onClick={handleLookup}
                disabled={loading || !lookupUsername}
                style={{ padding: '8px 12px', width: 'auto' }}
              >
                Find
              </button>
            </div>
            {lookupResult && (
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', background: 'rgba(0,0,0,0.2)', padding: '8px', borderRadius: '4px', wordBreak: 'break-all' }}>
                {lookupResult}
              </div>
            )}
          </div>

          <div className="mine-section">
            <button className="mine-btn" onClick={handleMine} disabled={loading || !activeChain}>
              {loading ? <Clock className="spinner" size={20} /> : <Pickaxe size={20} />}
              {loading ? "MINING..." : "MINE BLOCK"}
            </button>
          </div>
        </nav>

        {/* Content Area */}
        <main className="content">
          {!activeChain && (
            <div className="form-container">
              <div className="form-card" style={{ textAlign: 'center' }}>
                <Server size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px' }} />
                <h2>No Network Active</h2>
                <p style={{ color: 'var(--text-muted)' }}>You must select or deploy a new Permissioned Blockchain Network from the sidebar to begin operations.</p>
              </div>
            </div>
          )}

          {activeTab === 'dashboard' && chainInfo && activeChain && (
            <div className="dashboard-grid">
              <div className="stats-row">
                <div className="stat-card" style={{ background: 'rgba(0, 240, 255, 0.05)', border: '1px solid rgba(0, 240, 255, 0.2)' }}>
                  <div className="stat-header" style={{ color: 'var(--accent-cyan)' }}><Layers size={18} /> My Balance</div>
                  <div className="stat-value" style={{ color: 'var(--accent-cyan)' }}>{balance} Coins</div>
                </div>
                <div className="stat-card">
                  <div className="stat-header"><Server size={18} /> Chain ID</div>
                  <div className="stat-value mono">{chainInfo.chain_id}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-header"><Layers size={18} /> Height</div>
                  <div className="stat-value">{chainInfo.height}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-header"><ShieldCheck size={18} /> Clearance Level</div>
                  <div className="stat-value" style={{
                    color: userLevel >= 5 ? 'var(--accent-red)' :
                      userLevel >= 3 ? 'var(--accent-cyan)' : 'inherit'
                  }}>
                    Level {userLevel}
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-header"><Clock size={18} /> Pending Txs</div>
                  <div className="stat-value">{chainInfo.pending_transactions}</div>
                </div>
              </div>

              <div className="blocks-list">
                <div className="section-title"><Box size={22} /> Recent Blocks</div>
                {blocks.map(block => (
                  <div key={block.hash} className="block-item">
                    <div className="block-left">
                      <div className="block-height-badge">#{block.height}</div>
                      <div className="block-hash">{block.hash}</div>
                    </div>
                    <div className="block-right">
                      {block.transactions.length} Transactions
                    </div>
                  </div>
                ))}
                {blocks.length === 0 && <div style={{ color: 'var(--text-muted)', padding: '16px' }}>No blocks secured yet. Wait for next consensus cycle or force mine.</div>}
              </div>
            </div>
          )}

          {activeTab === 'transfer' && activeChain && (
            <div className="form-container">
              <div className="form-card">
                <h2><Send size={28} /> Deploy Funds</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
                  Executing transfer as <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{userCredentials.address}</span>
                </p>
                <div className="form-group">
                  <label>Recipient Address</label>
                  <input className="form-input" placeholder="e.g., target_address_0xa..." value={formData.recipient} onChange={e => setFormData({ ...formData, recipient: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Amount (Coins)</label>
                  <input className="form-input" type="number" placeholder="0.00" value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })} />
                </div>
                <button className="submit-btn" disabled={loading} onClick={() => handleSubmit('transfer')}>
                  {loading ? <Clock className="spinner" size={20} /> : <Send size={20} />}
                  AUTHORIZE TRANSFER
                </button>
              </div>
            </div>
          )}

          {activeTab === 'permissions' && activeChain && (
            <div className="form-container">
              <div className="form-card">
                <h2><UserPlus size={28} /> Change Clearance Level</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
                  Acting Admin: <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{userCredentials.address}</span>
                </p>
                <div className="form-group">
                  <label>Target Officer Address</label>
                  <input className="form-input" placeholder="e.g., officer_0x8..." value={formData.target} onChange={e => setFormData({ ...formData, target: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>New Clearance Level</label>
                  <select className="form-input" value={formData.level} onChange={e => setFormData({ ...formData, level: e.target.value })}>
                    <option value="1">Level 1 - Unclassified</option>
                    <option value="2">Level 2 - Restricted</option>
                    <option value="3">Level 3 - Confidential</option>
                    <option value="4">Level 4 - Secret</option>
                    <option value="5">Level 5 - Top Secret</option>
                  </select>
                </div>
                <button className="submit-btn" disabled={loading} onClick={() => handleSubmit('promote')}>
                  {loading ? <Clock className="spinner" size={20} /> : <UserPlus size={20} />}
                  UPDATE CLEARANCE
                </button>
              </div>
            </div>
          )}

          {activeTab === 'intel' && activeChain && (
            <div className="form-container" style={{ display: 'flex', gap: '24px', flexDirection: 'row', alignItems: 'flex-start' }}>
              <div className="form-card" style={{ flex: 1 }}>
                <h2><FileLock2 size={28} /> Encrypt Classified Intel</h2>
                <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
                  Author: <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{userCredentials.address}</span>
                </p>
                <div className="form-group">
                  <label>Intel Designation (ID)</label>
                  <input className="form-input" placeholder="e.g., Operation-Overlord" value={formData.dataId} onChange={e => setFormData({ ...formData, dataId: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Content</label>
                  <textarea className="form-input" placeholder="Enter sensitive intelligence data here..." value={formData.content} onChange={e => setFormData({ ...formData, content: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Security Requirement</label>
                  <select className="form-input" value={formData.level} onChange={e => setFormData({ ...formData, level: e.target.value })}>
                    <option value="5">Level 5 - Top Secret</option>
                    <option value="3">Level 3 - Confidential</option>
                    <option value="1">Level 1 - Public</option>
                  </select>
                </div>
                <button className="submit-btn" disabled={loading} onClick={() => handleSubmit('store')}>
                  {loading ? <Clock className="spinner" size={20} /> : <FileLock2 size={20} />}
                  ENCRYPT & STORE
                </button>
              </div>

              <div className="form-card" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.2)' }}>
                <h2>Inbox / Authorized Intel</h2>
                <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {intelList.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)' }}>No intelligence accessible at your current clearance level.</p>
                  ) : (
                    intelList.map(intel => (
                      <div key={intel.id} style={{ padding: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.1)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <strong className="mono" style={{ color: 'var(--accent-cyan)' }}>{intel.id}</strong>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Level {intel.security_level}</span>
                        </div>
                        <button
                          className="submit-btn"
                          style={{ padding: '6px', fontSize: '0.85rem' }}
                          onClick={() => handleReadIntel(intel.id)}
                        >
                          DECRYPT MESSAGE
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {decryptedIntel && (
                  <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(0, 240, 255, 0.05)', border: '1px solid var(--accent-cyan)', borderRadius: '8px' }}>
                    <h3 style={{ color: 'var(--accent-cyan)', marginBottom: '8px' }}>Decrypted: {decryptedIntel.id}</h3>
                    <p style={{ whiteSpace: 'pre-wrap', fontFamily: 'JetBrains Mono', fontSize: '0.9rem' }}>{decryptedIntel.content}</p>
                    <button className="nav-btn" style={{ marginTop: '12px', color: 'var(--text-muted)' }} onClick={() => setDecryptedIntel(null)}>Close</button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;