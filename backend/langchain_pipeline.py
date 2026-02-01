from langchain_community.document_loaders import PyPDFLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma
import os 
from dotenv import load_dotenv
load_dotenv()

LLM_MODEL = os.getenv("LLM_MODEL", "gemini").lower()
print(LLM_MODEL)
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL_NAME = os.getenv("GEMINI_MODEL_NAME", "gemini-2.5-flash")

embedding_model = HuggingFaceEmbeddings(
    model_name="sentence-transformers/all-MiniLM-L6-v2",
    model_kwargs={'device':'cpu'},
    encode_kwargs={'normalize_embeddings':True}
)
    

db = Chroma(persist_directory="./vector_db", embedding_function=embedding_model)

def chunk_documents(documents):
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=700,
        chunk_overlap=100
    )
    chunks = splitter.split_documents(documents)
    return chunks

def store_chunks(chunks):
    db.add_documents(chunks)
    db.persist()

def retriever(query):
    result = db.similarity_search(query, k=5)
    docs = [doc for doc in result]
    print(f"Number of context documents retrieved: {len(docs)}")
    return docs

def build_prompt(context_doc, query):
    context = "\n\n".join(doc.page_content for doc in context_doc)

    prompt = f"""
    you are a helpful assistant
    Rule:
    - use ONLY using the provided context
    - If context is not sufficient, just say "I don't know" nothing else
    - Do NOT use any outside knowledge.
    - Don't give extra explanation, Keep the answer concise and precise

    Context: 
    {context}
    Question: 
    {query}
    """
    return prompt


def llm(prompt):
    if LLM_MODEL == "ollama":
        return _ollama(prompt)
    else:
        return _gemini(prompt)

def _ollama(prompt):
    import ollama
    res = ollama.chat(
        model="phi3:mini",
        messages=[{"role":"user","content":prompt}]
    )
    print(f"Reponse from LLM: ",res)
    return res["message"]["content"]

def _gemini(prompt):
    from langchain_google_genai import ChatGoogleGenerativeAI
    
    if not GEMINI_API_KEY:
        print("Please provide the gemini api key")
        raise ValueError("GEMINI_API_KEY is not provided")
    
    llm = ChatGoogleGenerativeAI(
        model=GEMINI_MODEL_NAME,
        google_api_key=GEMINI_API_KEY,
        temperature=0.1,
        max_output_tokens=1024,
    )

    response = llm.invoke(prompt)
    if not response or not response.content:
        return "I don't know"

    return response.content

def file_exist(file_hash:str) -> bool:
    res = db.get(
        where={"file_hash": file_hash},
        limit=1
    )
    return len(res["documents"]) > 0

def reset_db():
    data = db.get()
    ids = data["ids"]
    if ids:
        db.delete(ids=ids)
    else:
        print("Database is already empty.")

def delete_by_hash(file_hash: str):
    data = db.get(include=["metadatas"])
    ids_to_delete = []

    for i, meta in enumerate(data["metadatas"]):
        if meta["file_hash"] == file_hash:
            ids_to_delete.append(data["ids"][i])

    if ids_to_delete:
        db.delete(ids=ids_to_delete)
        
    return len(ids_to_delete)
        
def db_status():
    data = db.get(include=["metadatas", "documents", "embeddings"])

    total_chunks = len(data["ids"])
    
    files = {}
    for meta in data["metadatas"]:
        if not meta:
            continue
        file_hash = meta["file_hash"]
        file_name = meta["source"]

        if file_hash not in files:
            files[file_hash] = {
                "name": file_name,
                "hash": file_hash,
                "chunks": 0
            }
        files[file_hash]["chunks"] += 1


    return {
        "collection_name": db._collection.name,
        "total_files": len(files),
        "total_chunks": total_chunks,
        "files": list(files.values()),
    }   

# documents = load_documents("/Users/I528930/Downloads/docs")
# print(f"Number of documents: {len(documents)}")

# chunks = chunk_documents(documents)
# print(f"Length of chunks extracted: {len(chunks)}")

# store_chunks(chunks)
# print("Embedding completed and chunks are stored in the vector db")

# query ="What are the guidelines of dissertation"

# context_doc = retriever(query)

# prompt = build_prompt(context_doc, query)
# print("Context and prompt building completed!")

# response = llm(prompt)
# print(response)