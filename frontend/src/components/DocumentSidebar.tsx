import { useState, useCallback } from 'react';
import { Upload, File, Trash2, RefreshCw, Database, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { ragApi, type UploadedFile, type SystemStatus } from '@/lib/api';
import { cn } from '@/lib/utils';

interface DocumentSidebarProps {
  files: UploadedFile[];
  status: SystemStatus | null;
  onFileUploaded: (file: UploadedFile) => void;
  onFileDeleted: (fileId: string) => void;
  onReset: () => void;
  isUploading: boolean;
  setIsUploading: (uploading: boolean) => void;
}

export function DocumentSidebar({
  files,
  status,
  onFileUploaded,
  onFileDeleted,
  onReset,
  isUploading,
  setIsUploading,
}: DocumentSidebarProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const droppedFiles = Array.from(e.dataTransfer.files);
    for (const file of droppedFiles) {
      await handleUpload(file);
    }
  }, []);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles) {
      for (const file of Array.from(selectedFiles)) {
        await handleUpload(file);
      }
    }
    e.target.value = '';
  }, []);

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const uploadedFile = await ragApi.ingest(file);
      onFileUploaded(uploadedFile);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (fileId: string) => {
    setDeletingId(fileId);
    try {
      await ragApi.deleteDocument(fileId);
      onFileDeleted(fileId);
    } catch (error) {
      console.error('Delete failed:', error);
    } finally {
      setDeletingId(null);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    try {
      await ragApi.reset();
      onReset();
    } catch (error) {
      console.error('Reset failed:', error);
    } finally {
      setIsResetting(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="h-full flex flex-col bg-sidebar border-r border-sidebar-border">
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2 mb-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Database className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-sidebar-foreground">Documents</h2>
            <p className="text-xs text-muted-foreground">
              {status?.documentsCount ?? 0} files indexed
            </p>
          </div>
        </div>
        
        {/* Status indicator */}
        <div className="flex items-center gap-2 text-xs">
          <span 
            className={cn(
              "w-2 h-2 rounded-full",
              status?.isOnline ? "bg-status-online" : "bg-status-offline"
            )}
          />
          <span className="text-muted-foreground">
            {status?.isOnline ? 'System Online' : 'System Offline'}
          </span>
        </div>
      </div>

      {/* Upload Zone */}
      <div className="p-4">
        <label
          className={cn(
            "upload-zone flex flex-col items-center justify-center p-6 rounded-xl cursor-pointer",
            isDragging && "border-primary bg-[hsl(var(--upload-zone-hover))]",
            isUploading && "opacity-50 pointer-events-none"
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            className="hidden"
            onChange={handleFileSelect}
            multiple
            accept=".pdf,.doc,.docx,.txt,.md"
            disabled={isUploading}
          />
          <Upload className={cn(
            "w-8 h-8 mb-2 text-primary/60",
            isUploading && "animate-pulse-soft"
          )} />
          <span className="text-sm font-medium text-sidebar-foreground">
            {isUploading ? 'Uploading...' : 'Drop files here'}
          </span>
          <span className="text-xs text-muted-foreground mt-1">
            or click to browse
          </span>
        </label>
      </div>

      {/* File List */}
      <ScrollArea className="flex-1 px-4">
        <div className="space-y-2 pb-4">
          {files.length === 0 ? (
            <div className="text-center py-8">
              <File className="w-10 h-10 mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No documents yet</p>
              <p className="text-xs text-muted-foreground/70">Upload files to get started</p>
            </div>
          ) : (
            files.map((file) => (
              <div
                key={file.id}
                className="file-item group flex items-center gap-3 p-3 rounded-lg animate-slide-in-right"
              >
                <div className="flex-shrink-0 p-2 rounded-md bg-primary/10">
                  <File className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0 overflow-hidden">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <p className="text-sm font-medium text-sidebar-foreground truncate cursor-default">
                        {file.name}
                      </p>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs">
                      <p className="break-all">{file.name}</p>
                    </TooltipContent>
                  </Tooltip>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(file.size)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  onClick={() => handleDelete(file.id)}
                  disabled={deletingId === file.id}
                >
                  {deletingId === file.id ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </Button>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Reset Button */}
      <div className="p-4 border-t border-sidebar-border">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              className="w-full border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={files.length === 0 || isResetting}
            >
              {isResetting ? (
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <AlertCircle className="w-4 h-4 mr-2" />
              )}
              Reset Database
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset Database?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete all uploaded documents and chat history.
                This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleReset}
                className="bg-destructive hover:bg-destructive/90"
              >
                Reset Everything
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
