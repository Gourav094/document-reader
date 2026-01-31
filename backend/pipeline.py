import os 
from pypdf import PdfReader
import chromadb
import ollama

# I N G E S T I O N       P I P E L I N E

def load_documents(directory):
    documents = []

    for filename in os.listdir(directory):
        path = os.path.join(directory,filename)
        text = ""

        if filename.endswith(".txt"):
            with open(path, "r", encoding="utf-8") as f:
                text = f.read()

        elif filename.endswith(".pdf"):
            try:
                reader = PdfReader(path)
                for page in reader.pages:   
                    text += page.extract_text() + '\n'
            except Exception as e:
                print(f"Skipping corrupted pdf: {filename}")
                continue

        else: continue
      
        documents.append({
          "id": filename, 
            "text" : text.strip()
        })   
    return documents
    

def chunk_documents(documents):
    chunks = []

    for doc in documents:
        text = doc["text"]
        chunk = create_chunks(text)

        for ind, doc_chunk in enumerate(chunk):
            chunks.append({
                "id": f"{doc['id']}_chunk{ind}",
                "text": doc_chunk,
                "metadata":{
                    "document": doc['id'],
                    "chunk_index": ind
                }
            })

    return chunks

def create_chunks(text, chunk_size = 300, overlap = 100):
    chunk = [] 
    words = text.split()
    step = chunk_size - overlap

    for i in range(0, len(words), step):
        word_chunks = words[i: i + chunk_size]

        if word_chunks:
            chunk.append(" ".join(word_chunks)) 

    return chunk


def get_embedding(text):
    return ollama.embeddings(
        model="nomic-embed-text",
        prompt=text
    )['embedding']

client = chromadb.Client()
collection = client.get_or_create_collection(name="rag")

def store_chunks(chunks):
    for c in chunks:
        collection.add(
            ids=[c["id"]],
            embeddings=[get_embedding(c["text"])],
            documents=[c["text"]],
            metadatas=[c["metadata"]]
        )



# R E T R I E V A L       P I P E L I N E

def retrieve(query, k = 3):
    query_embed = get_embedding(query)
    results = collection.query(
        query_embeddings=[query_embed],
        n_results=k
    )
    return results["documents"][0], results["metadatas"][0]


def build_context(docs, max_chunks = 3):
    selected = docs[0:max_chunks]
    return "\n\n".join(selected)


def build_prompt(context, query):
    return f"""
    You are question answering assistant
    Rules:
    - If the answer not present in the document, say i don't know
    - Do not add extra information
    - be friendly to hi and hello
    - Answer only from the provided context
    Context: {context}
    Question: {query}
    """

def llm(prompt):
    res = ollama.chat(
        model="mistral:latest",
        messages=[{"role":"user", "content":prompt}]
    )
    return res["message"]["content"]



documents = load_documents("/Users/I528930/Downloads/docs")
print(f"Number of documents: {len(documents)}")

chunks = chunk_documents(documents)
print(f"Length of chunks extracted: {len(chunks)}")

store_chunks(chunks)
print("Embedding completed and chunks are stored in the vector db")

docs, metadata = retrieve(query)

context = build_context(docs)
print("Context building completed!")

prompt = build_prompt(context, query)

response = llm(prompt)
print(response)