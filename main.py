from pipeline import load_documents, chunk_documents, store_chunks, retrieve, build_context, build_prompt, llm

query = "I am in love with someone"

if __name__ == "__main__":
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