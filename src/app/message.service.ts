// message.service.ts
import { Injectable } from '@angular/core';
import { ethers } from 'ethers';

declare global {
  interface Window {
    ethereum?: any;
  }
}

export interface Message {
  [0]: string;
  [1]: string;
  timestamp: bigint;
}

// Network configurations
const BASE_NETWORKS = {
  mainnet: {
    chainId: '0x2105',
    chainName: 'Base Mainnet',
    rpcUrls: ['https://mainnet.base.org'],
    blockExplorerUrls: ['https://basescan.org'],
    nativeCurrency: {
      name: 'Ethereum',
      symbol: 'ETH',
      decimals: 18,
    },
  },
  sepolia: {
    chainId: '0x14a34',
    chainName: 'Base Sepolia',
    rpcUrls: ['https://sepolia.base.org'],
    blockExplorerUrls: ['https://sepolia.basescan.org'],
    nativeCurrency: {
      name: 'Ethereum',
      symbol: 'ETH',
      decimals: 18,
    },
  }
};

@Injectable({
  providedIn: 'root'
})
export class MessageService {
  private provider?: ethers.BrowserProvider;
  private signer?: ethers.JsonRpcSigner;
  private contract?: ethers.Contract;

  private contractAddress = '0x52e855F80a44076F7c77D8178dD9b96d17ba55F6';
  private contractABI = [
    "function sendMessage(string _content) external",
    "function getAllMessages() external view returns (tuple(address sender, string content, uint256 timestamp)[])",
    "function getMessageCount() external view returns (uint256)",
    "event NewMessage(address indexed sender, string content, uint256 timestamp)"
  ];

  // Base network IDs
  private readonly baseChainIds = new Set([
    '0x2105',    // Base Mainnet
    '0x14a34',   // Base Sepolia
    '8453',      // Base Mainnet (decimal)
    '84532'      // Base Sepolia (decimal)
  ]);

  async connectWallet(): Promise<string> {
    if (!window.ethereum) {
      throw new Error('MetaMask not installed');
    }

    // Check current network first
    await this.checkAndSwitchNetwork();

    await window.ethereum.request({ method: 'eth_requestAccounts' });
    this.provider = new ethers.BrowserProvider(window.ethereum);
    this.signer = await this.provider.getSigner();
    this.contract = new ethers.Contract(this.contractAddress, this.contractABI, this.signer);

    return await this.signer.getAddress();
  }

  async checkAndSwitchNetwork(): Promise<void> {
    if (!window.ethereum) return;

    try {
      const chainId = await window.ethereum.request({ method: 'eth_chainId' });

      if (!this.isBaseNetwork(chainId)) {
        const userConfirmed = confirm(
          'You are not connected to Base network. Would you like to switch to Base Mainnet?'
        );

        if (userConfirmed) {
          await this.switchToBaseNetwork();
        } else {
          throw new Error('Please connect to Base network to use this application');
        }
      }
    } catch (error) {
      console.error('Network check failed:', error);
      throw error;
    }
  }

  private isBaseNetwork(chainId: string): boolean {
    return this.baseChainIds.has(chainId);
  }

  private async switchToBaseNetwork(): Promise<void> {
    try {
      // Try to switch to Base Mainnet
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: BASE_NETWORKS.mainnet.chainId }],
      });
    } catch (switchError: any) {
      // This error code indicates that the chain has not been added to MetaMask
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [BASE_NETWORKS.mainnet],
          });
        } catch (addError) {
          throw new Error('Failed to add Base network to MetaMask');
        }
      } else {
        throw new Error('Failed to switch to Base network');
      }
    }
  }

  async getCurrentNetwork(): Promise<string> {
    if (!window.ethereum) return 'unknown';

    try {
      const chainId = await window.ethereum.request({ method: 'eth_chainId' });
      return this.getNetworkName(chainId);
    } catch (error) {
      console.error('Failed to get network:', error);
      return 'unknown';
    }
  }

  private getNetworkName(chainId: string): string {
    switch (chainId) {
      case '0x2105':
      case '8453':
        return 'Base Mainnet';
      case '0x14a34':
      case '84532':
        return 'Base Sepolia';
      default:
        return `Unknown (${chainId})`;
    }
  }

  async sendMessage(content: string): Promise<any> {
    if (!this.contract) throw new Error('Wallet not connected');

    // Double-check network before sending
    await this.checkAndSwitchNetwork();

    const tx = await this.contract['sendMessage'](content);
    return await tx.wait();
  }

  async getMessages(): Promise<Message[]> {
    if (!this.contract) throw new Error('Wallet not connected');

    const messages = await this.contract['getAllMessages']();
    return messages as Message[];
  }

  async getMessageCount(): Promise<number> {
    if (!this.contract) throw new Error('Wallet not connected');

    const count = await this.contract['getMessageCount']();
    return Number(count);
  }

  isConnected(): boolean {
    return !!this.contract;
  }
}