from fastapi import FastAPI, HTTPException, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
from langchain_pipeline import chunk_documents, store_chunks, retriever, build_prompt, llm, file_exist, debug_chunks_per_file, reset_db, delete_by_hash, db_status
from langchain_core.documents import Document
import hashlib
import os
import io
from pypdf import PdfReader

app = FastAPI()

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Frontend URLs
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all headers
)

DIRECTORY = "./data"
os.makedirs(DIRECTORY, exist_ok=True)
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

@app.get("/")
def health():
    return {"message": "Running on http://localhost:3000", "status":"ok"}

class QueryRequest(BaseModel):
    query: str

class QueryResponse(BaseModel):
    query:str
    answer:str
    sources: list[str]

@app.post("/query")
def query_document(request: QueryRequest):
    try:
        debug_chunks_per_file()
        # Just give query and get response
        context_docs = retriever(request.query)
        prompt = build_prompt(context_docs, request.query)
        
        answer = llm(prompt)
        sources = list(set(doc.metadata.get("source", "unknown") for doc in context_docs))

        return QueryResponse(
            query=request.query,
            answer=answer,
            sources=sources
        )
    except Exception as e:
        print(f"Error in pipeline \n", e)
        raise HTTPException(status_code=500, detail=str(e))
    

def compute_hash(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest() 


@app.post("/ingest")
async def ingest(files: list[UploadFile] = File(...)):
    try:
        documents = []
        skipped = 0
        file_hashes = []

        for file in files:
            print(f"Processing file: {file.filename}")
            text = ""
            # At this point content is in memory, disk is not utilised
            content = await file.read()
            if len(content) > MAX_FILE_SIZE:
                raise HTTPException(status_code=400, detail=f"File {file.filename} exceeds maximum allowed size of {MAX_FILE_SIZE} bytes.")

            file_hash = compute_hash(content)
            if file_exist(file_hash):
                skipped += 1
                print(f"File {file.filename} already exists. Skipping.")
                continue

            if file.filename.endswith(".pdf"):
                reader = PdfReader(io.BytesIO(content))
                for page in reader.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text += page_text + "\n"

            elif file.filename.endswith(".txt"):
                text = content.decode("utf-8")
            else:
                continue
            
            documents.append(Document(
                page_content=text.strip(),
                metadata={
                    "source": file.filename,
                    "file_hash": file_hash
                }
            ))
            file_hashes.append(file_hash)

        if not documents:
            return {
                "message": "No new documents to upload.",
                "status":200,
                "document_uploaded": 0,
                "chunks_created": 0,
                "skipped_files": skipped
            }
        chunks = chunk_documents(documents)
        print(f"Number of chunks created: {len(chunks)}")
        store_chunks(chunks)

        return {
            "message": "Documents uploaded successfully!",
            "status":200,
            "document_uploaded": len(documents),
            "chunks_created": len(chunks),
            "skipped_files": skipped
        }
    except Exception as e:
        print(f"Error in storing document! ", e)
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/file/{file_hash}")
def delete_document_by_hash(file_hash: str):
    try:
        count = delete_by_hash(file_hash)
        return {
            'message': f'Document with id {file_hash} deleted successfully!',
            'chunks_deleted': count,
            'status': 200
        }
    except Exception as e:
        print(f"Error in deleting document! ", e)
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/reset")
def reset_database():
    try:
        reset_db()
        return {
            "message": "Database reset successfully!",
            "status": "200"
        }
    except Exception as e:
        print(f"Error in resetting database! ", e)
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/status")
def status():
    try:
        status = db_status()
        return status
    except Exception as e:
        print(f"Error in fetch database status: ", e)
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=3000)