// src/api.js
import axios from 'axios';

const API_URL = 'http://localhost:8000';

export const api = {
    // --- Authentication ---
    register: (username, password) =>
        axios.post(`${API_URL}/auth/register`, { username, password }),

    login: (username, password) =>
        axios.post(`${API_URL}/auth/login`, { username, password }),

    // --- Chain Management ---
    createChain: (username, chainName) =>
        axios.post(`${API_URL}/chain/create`, { username, chain_name: chainName }),

    inviteUser: (chainId, targetUsername) =>
        axios.post(`${API_URL}/chain/invite`, { chain_id: chainId, target_username: targetUsername }),

    getAddressByUsername: (username) =>
        axios.get(`${API_URL}/user/address/${username}`),

    // Get Chain Status
    getInfo: (chainId) =>
        axios.get(`${API_URL}/chain/info`, { params: { chain_id: chainId } }),

    // Get Account Balance
    getBalance: (chainId, address) =>
        axios.get(`${API_URL}/account/balance`, { params: { chain_id: chainId, address } }),

    // Get Recent Blocks
    getBlocks: (chainId) =>
        axios.get(`${API_URL}/chain/blocks`, { params: { chain_id: chainId } }),

    // Send Transaction
    sendTransaction: (chainId, sender, recipient, amount, privateKey) =>
        axios.post(`${API_URL}/transaction/transfer`, {
            chain_id: chainId, sender, recipient, amount, private_key: privateKey
        }),

    // Get User Permission Level
    getUserLevel: (chainId, address) =>
        axios.get(`${API_URL}/permissions/user/${address}`, { params: { chain_id: chainId } }),

    // Promote User (Permission System)
    promoteUser: (chainId, sender, target, level, privateKey) =>
        axios.post(`${API_URL}/permissions/promote`, {
            chain_id: chainId, sender, target, level, private_key: privateKey
        }),

    // Store Data (Intel)
    storeData: (chainId, sender, dataId, content, level, privateKey) =>
        axios.post(`${API_URL}/data/store`, {
            chain_id: chainId, sender, data_id: dataId, content, security_level: level, private_key: privateKey
        }),

    // Get Accessible Intel
    getAccessibleData: (chainId, userAddress) =>
        axios.get(`${API_URL}/data/accessible`, { params: { chain_id: chainId, user_address: userAddress } }),

    // Read Specific Intel
    readData: (chainId, dataId, userAddress) =>
        axios.get(`${API_URL}/data/access/${dataId}`, { params: { chain_id: chainId, user_address: userAddress } }),

    // Force Mine (Demo Only)
    mineBlock: (chainId, validatorAddress, privateKey) =>
        axios.post(`${API_URL}/mine`, null, {
            params: { chain_id: chainId, validator_address: validatorAddress, private_key: privateKey }
        })
};