import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MessageService, Message } from './message.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "app.component.html",
  styleUrls: ["app.component.scss"]
})
export class AppComponent implements OnInit {
  isConnected = false;
  userAddress = '';
  shortAddress = '';
  newMessage = '';
  isLoading = false;
  messages: Message[] = [];
  currentNetwork = '';
  isCorrectNetwork = false;

  constructor(private messageService: MessageService) { }

  async ngOnInit() {
    await this.loadMessages();
    // Listen for network changes
    if (window.ethereum) {
      window.ethereum.on('chainChanged', () => {
        window.location.reload();
      });
    }
  }

  async connectWallet() {
    try {
      this.userAddress = await this.messageService.connectWallet();
      this.shortAddress = `${this.userAddress.slice(0, 6)}...${this.userAddress.slice(-4)}`;
      this.isConnected = this.messageService.isConnected();
      await this.checkNetwork();
      await this.loadMessages();
    } catch (error) {
      console.error('Connection failed:', error);
      alert('Failed to connect wallet: ' + (error as Error).message);
    }
  }

  async checkNetwork() {
    try {
      this.currentNetwork = await this.messageService.getCurrentNetwork();
      this.isCorrectNetwork = this.currentNetwork.includes('Base');
    } catch (error) {
      console.error('Failed to check network:', error);
      this.isCorrectNetwork = false;
    }
  }

  async switchToBase() {
    try {
      await this.messageService.checkAndSwitchNetwork();
      await this.checkNetwork();
      if (this.isCorrectNetwork) {
        await this.loadMessages();
      }
    } catch (error) {
      console.error('Failed to switch network:', error);
      alert('Failed to switch network: ' + (error as Error).message);
    }
  }

  async sendMessage() {
    if (!this.newMessage.trim()) return;

    this.isLoading = true;
    try {
      await this.messageService.sendMessage(this.newMessage);
      this.newMessage = '';
      await this.loadMessages();
      alert('Message sent successfully!');
    } catch (error) {
      console.error('Send message failed:', error);
      alert('Failed to send message: ' + (error as Error).message);
    } finally {
      this.isLoading = false;
    }
  }

  async loadMessages() {
    try {
      if (this.isConnected && this.isCorrectNetwork) {
        this.messages = await this.messageService.getMessages();
        // Convert BigInt to number for timestamp and reverse order
        this.messages = this.messages.map(msg => ({
          ...msg,
          timestamp: msg.timestamp
        })).reverse(); // Show newest first
      }
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  }

  shortenAddress(message: Message): string {
    return `${message[0]?.slice(0, 6)}...${message[0]?.slice(-4)}`;
  }

  formatTimestamp(timestamp: bigint): string {
    return new Date(Number(timestamp) * 1000).toLocaleString();
  }
}