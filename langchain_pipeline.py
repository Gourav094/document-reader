from langchain_community.document_loaders import PyPDFLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.embeddings import OllamaEmbeddings
from langchain_chroma import Chroma
import os
import ollama

embedding_model = OllamaEmbeddings(model="nomic-embed-text")

def load_documents(directory):
    documents = []
    for filename in os.listdir(directory):
        path  = os.path.join(directory, filename)

        if(filename.endswith(".pdf")):
            loader = PyPDFLoader(path)
            documents.extend(loader.load())
        
        elif(filename.endswith(".txt")):
            loader = TextLoader(path)
            documents.extend(loader.load())
    
    return documents


def chunk_documents(documents):
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=100
    )
    chunks = splitter.split_documents(documents)
    return chunks

def store_chunks(chunks):
    return Chroma.from_documents(
        documents=chunks,
        embedding=embedding_model,
        persist_directory="./vector_db"
    )

def retriever(query):
    db = Chroma(persist_directory="./vector_db", embedding_function=embedding_model)
    result = db.similarity_search_with_score(query, k=3)
    docs = [doc for doc,score in result]
    return docs

def build_prompt(context_doc, query):
    context = "\n\n".join(doc.page_content for doc in context_doc)

    prompt = f"""
    you are a helpful assistant
    Rule:
    - If ans does not present in the document, give i don't know
    - Answer only from the context

    Context: {context}
    Question: {query}
    """
    return prompt

def llm(prompt):
    res = ollama.chat(
        model="phi3:mini",
        messages=[{"role":"user","content":prompt}]
    )
    print("=======================")
    print(res)
    print("=======================")
    return res["message"]["content"]


documents = load_documents("/Users/I528930/Downloads/docs")
print(f"Number of documents: {len(documents)}")

chunks = chunk_documents(documents)
print(f"Length of chunks extracted: {len(chunks)}")

store_chunks(chunks)
print("Embedding completed and chunks are stored in the vector db")

query ="What are the guidelines of dissertation"

context_doc = retriever(query)

prompt = build_prompt(context_doc, query)
print("Context and prompt building completed!")

response = llm(prompt)
print(response)