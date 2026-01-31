// RAG API - Connects to FastAPI backend at http://localhost:3000

const API_BASE_URL = 'http://localhost:3000';

export interface UploadedFile {
  id: string;       // file_hash from backend
  name: string;     // source filename
  size: number;     // chunk count (displayed as chunks)
  uploadedAt: Date;
  status: 'processing' | 'ready' | 'error';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: string[];  // Source files referenced in answer
  timestamp: Date;
}

export interface SystemStatus {
  isOnline: boolean;
  documentsCount: number;
  lastUpdated: Date;
}

// Backend response types
interface StatusResponse {
  collection_name: string;
  total_files: number;
  total_chunks: number;
  files: Array<{
    name: string;
    hash: string;
    chunks: number;
  }>;
}

interface IngestResponse {
  message: string;
  status: number;
  document_uploaded: number;
  chunks_created: number;
  skipped_files: number;
}

interface QueryResponse {
  query: string;
  answer: string;
  sources: string[];
}

interface DeleteResponse {
  message: string;
  chunks_deleted: number;
  status: number;
}

interface ResetResponse {
  message: string;
  status: string;
}

// In-memory chat history (persists during session)
let chatHistory: ChatMessage[] = [];

export const ragApi = {
  // Check if backend is online
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${API_BASE_URL}/`);
      const data = await response.json();
      return data.status === 'ok';
    } catch {
      return false;
    }
  },

  // Ingest documents - POST /ingest
  async ingest(file: File): Promise<UploadedFile> {
    const formData = new FormData();
    formData.append('files', file);

    const response = await fetch(`${API_BASE_URL}/ingest`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Upload failed');
    }

    const data: IngestResponse = await response.json();
    
    // After upload, fetch status to get the file hash
    const status = await this.getStatusRaw();
    const uploadedFileInfo = status.files.find(f => f.name === file.name);
    
    return {
      id: uploadedFileInfo?.hash || crypto.randomUUID(),
      name: file.name,
      size: uploadedFileInfo?.chunks || data.chunks_created,
      uploadedAt: new Date(),
      status: 'ready',
    };
  },

  // Query the RAG system - POST /query
  async query(question: string): Promise<{ answer: string; sources: string[] }> {
    const response = await fetch(`${API_BASE_URL}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: question }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Query failed');
    }

    const data: QueryResponse = await response.json();
    return {
      answer: data.answer,
      sources: data.sources,
    };
  },

  // Reset the entire database - DELETE /reset
  async reset(): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/reset`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Reset failed');
    }

    // Clear local chat history
    chatHistory = [];
  },

  // Delete a specific document - DELETE /file/{hash}
  async deleteDocument(fileHash: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/file/${fileHash}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Delete failed');
    }
  },

  // Get raw status from backend - GET /status
  async getStatusRaw(): Promise<StatusResponse> {
    const response = await fetch(`${API_BASE_URL}/status`);
    
    if (!response.ok) {
      throw new Error('Failed to fetch status');
    }

    return response.json();
  },

  // Get system status - GET /status
  async getStatus(): Promise<SystemStatus> {
    try {
      const isOnline = await this.healthCheck();
      const data = await this.getStatusRaw();
      
      return {
        isOnline,
        documentsCount: data.total_files,
        lastUpdated: new Date(),
      };
    } catch {
      return {
        isOnline: false,
        documentsCount: 0,
        lastUpdated: new Date(),
      };
    }
  },

  // Get all uploaded files - GET /status (extracts file list)
  async getFiles(): Promise<UploadedFile[]> {
    try {
      const data = await this.getStatusRaw();
      
      return data.files.map(file => ({
        id: file.hash,
        name: file.name,
        size: file.chunks,
        uploadedAt: new Date(),
        status: 'ready' as const,
      }));
    } catch {
      return [];
    }
  },

  // Get chat history (local)
  async getChatHistory(): Promise<ChatMessage[]> {
    return [...chatHistory];
  },

  // Add message to chat (local)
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
