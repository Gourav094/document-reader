import { useState, useEffect, useRef } from 'react';
import { DocumentSidebar } from '@/components/DocumentSidebar';
import { ChatArea } from '@/components/ChatArea';
import { ragApi, type UploadedFile, type ChatMessage, type SystemStatus } from '@/lib/api';
import { Menu, PanelLeftClose, PanelLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable';
import { cn } from '@/lib/utils';
import type { ImperativePanelHandle } from 'react-resizable-panels';

const Index = () => {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Ref for programmatically controlling the sidebar panel
  const sidebarPanelRef = useRef<ImperativePanelHandle>(null);

  useEffect(() => {
    // Fetch initial data
    const fetchData = async () => {
      const [filesData, statusData] = await Promise.all([
        ragApi.getFiles(),
        ragApi.getStatus(),
      ]);
      setFiles(filesData);
      setStatus(statusData);
    };
    fetchData();
  }, []);

  const handleFileUploaded = (file: UploadedFile) => {
    setFiles((prev) => [...prev, file]);
    setStatus((prev) => prev ? { ...prev, documentsCount: prev.documentsCount + 1 } : null);
  };

  const handleFileDeleted = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    setStatus((prev) => prev ? { ...prev, documentsCount: prev.documentsCount - 1 } : null);
  };

  const handleReset = () => {
    setFiles([]);
    setMessages([]);
    setStatus((prev) => prev ? { ...prev, documentsCount: 0 } : null);
  };

  const handleNewMessage = (message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  };

  // Toggle sidebar using the panel API
  const toggleSidebar = () => {
    const panel = sidebarPanelRef.current;
    if (panel) {
      if (sidebarCollapsed) {
        panel.expand();
      } else {
        panel.collapse();
      }
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Mobile view */}
      <div className="lg:hidden flex flex-col h-full w-full">
        <Button
          variant="ghost"
          size="icon"
          className="fixed top-4 left-4 z-50"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        >
          {sidebarCollapsed ? <Menu className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
        </Button>

        {!sidebarCollapsed && (
          <>
            <div
              className="fixed inset-0 bg-black/50 z-30"
              onClick={() => setSidebarCollapsed(true)}
            />
            <aside className="fixed z-40 h-full w-72">
              <DocumentSidebar
                files={files}
                status={status}
                onFileUploaded={handleFileUploaded}
                onFileDeleted={handleFileDeleted}
                onReset={handleReset}
                isUploading={isUploading}
                setIsUploading={setIsUploading}
              />
            </aside>
          </>
        )}

        <main className="flex-1 min-w-0">
          <ChatArea
            messages={messages}
            onNewMessage={handleNewMessage}
            hasDocuments={files.length > 0}
          />
        </main>
      </div>

      {/* Desktop view with resizable panels */}
      <div className="hidden lg:flex h-full w-full">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          {/* Sidebar Panel */}
          <ResizablePanel
            ref={sidebarPanelRef}
            defaultSize={22}
            minSize={15}
            maxSize={40}
            collapsible
            collapsedSize={0}
            onCollapse={() => setSidebarCollapsed(true)}
            onExpand={() => setSidebarCollapsed(false)}
            className="transition-all duration-200"
          >
            <DocumentSidebar
              files={files}
              status={status}
              onFileUploaded={handleFileUploaded}
              onFileDeleted={handleFileDeleted}
              onReset={handleReset}
              isUploading={isUploading}
              setIsUploading={setIsUploading}
            />
          </ResizablePanel>

          {/* Resize Handle - hidden when sidebar is collapsed */}
          {!sidebarCollapsed && (
            <ResizableHandle
              withHandle
              className="bg-border hover:bg-primary/20 transition-colors"
            />
          )}

          {/* Main Content Panel */}
          <ResizablePanel defaultSize={78} minSize={50}>
            <div className="h-full relative">
              {/* Collapse/Expand button */}
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-4 left-4 z-10 h-8 w-8"
                onClick={toggleSidebar}
              >
                {sidebarCollapsed ? (
                  <PanelLeft className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </Button>

              <ChatArea
                messages={messages}
                onNewMessage={handleNewMessage}
                hasDocuments={files.length > 0}
              />
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
};

export default Index;
