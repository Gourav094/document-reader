// Dummy API functions for RAG system
// These simulate API calls - replace with real endpoints later

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  uploadedAt: Date;
  status: 'processing' | 'ready' | 'error';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface SystemStatus {
  isOnline: boolean;
  documentsCount: number;
  lastUpdated: Date;
}

// Simulate network delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Dummy file storage
let uploadedFiles: UploadedFile[] = [];
let chatHistory: ChatMessage[] = [];

export const ragApi = {
  // Ingest a new document
  async ingest(file: File): Promise<UploadedFile> {
    await delay(1500); // Simulate upload + processing
    
    const newFile: UploadedFile = {
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      uploadedAt: new Date(),
      status: 'ready',
    };
    
    uploadedFiles.push(newFile);
    return newFile;
  },

  // Query the RAG system
  async query(question: string): Promise<string> {
    await delay(1200); // Simulate AI response time
    
    // Dummy responses based on question content
    const responses = [
      `Based on the documents you've uploaded, I found relevant information about "${question.slice(0, 30)}...". The documents contain several sections that address this topic, including detailed explanations and examples.`,
      `I've analyzed your documents and found the following insights regarding your question: The key points are summarized from multiple sources in your uploaded files.`,
      `According to the uploaded documents, here's what I found: This topic is covered extensively in your files, with various perspectives and data points to consider.`,
      `After searching through your document collection, I can provide the following answer: The information suggests multiple approaches to this topic based on the content available.`,
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  },

  // Reset the entire database
  async reset(): Promise<void> {
    await delay(800);
    uploadedFiles = [];
    chatHistory = [];
  },

  // Delete a specific document
  async deleteDocument(fileId: string): Promise<void> {
    await delay(500);
    uploadedFiles = uploadedFiles.filter(f => f.id !== fileId);
  },

  // Get system status
  async getStatus(): Promise<SystemStatus> {
    await delay(300);
    return {
      isOnline: true,
      documentsCount: uploadedFiles.length,
      lastUpdated: new Date(),
    };
  },

  // Get all uploaded files
  async getFiles(): Promise<UploadedFile[]> {
    await delay(200);
    return [...uploadedFiles];
  },

  // Get chat history
  async getChatHistory(): Promise<ChatMessage[]> {
    await delay(100);
    return [...chatHistory];
  },

  // Add message to chat
  addMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    const newMessage: ChatMessage = {
      ...message,
      id: crypto.randomUUID(),
      timestamp: new Date(),
    };
    chatHistory.push(newMessage);
    return newMessage;
  },
};
