from langchain_community.document_loaders import PyPDFLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import OllamaEmbeddings
from langchain_chroma import Chroma
import ollama

embedding_model = OllamaEmbeddings(model="nomic-embed-text")
db = Chroma(persist_directory="./vector_db", embedding_function=embedding_model)

def chunk_documents(documents):
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=100
    )
    chunks = splitter.split_documents(documents)
    return chunks

def store_chunks(chunks):
    db.add_documents(chunks)
    
def debug_chunks_per_file():
    res = db.get(include=["metadatas"])
    from collections import Counter
    sources = [m["source"] for m in res["metadatas"]]
    print(Counter(sources))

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
    - Answer only from the context
    - If context is not sufficient, say "I don't know"
    - Don't give long output, stay to the point
    - Keep the answer concise and precise

    Context: {context}
    Question: {query}
    """
    return prompt

def llm(prompt):
    res = ollama.chat(
        model="phi3:mini",
        messages=[{"role":"user","content":prompt}]
    )
    print(f"Reponse from LLM: ",res)
    return res["message"]["content"]


def file_exist(file_hash:str) -> bool:
    res = db.get(
        where={"file_hash": file_hash},
        limit=1
    )
    return len(res["documents"]) > 0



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