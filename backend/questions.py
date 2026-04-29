from models import Difficulty, Question, QuestionType

QUESTION_TEMPLATES: dict[str, dict[str, list[str]]] = {
    "data-science": {
        "coding": [
            "Implement a function to calculate the Pearson correlation coefficient between two arrays.",
            "Write a function to perform k-means clustering on a 2D dataset.",
            "Implement a decision tree classifier from scratch.",
            "Write a function to compute the moving average of a time series.",
            "Implement a function to calculate precision, recall, and F1-score.",
        ],
        "technical": [
            "Explain the bias-variance tradeoff and how it affects model selection.",
            "What is the difference between supervised and unsupervised learning? Give examples of each.",
            "Explain how gradient descent works and its variants.",
            "What is cross-validation and why is it important in model evaluation?",
            "Explain the concept of feature engineering and its importance.",
        ],
    },
    "generative-ai": {
        "coding": [
            "Implement a simple RAG pipeline that retrieves relevant documents and generates a response.",
            "Write a function to calculate token count for a given text using a simple tokenizer.",
            "Implement a basic prompt template system with variable substitution.",
            "Write a function to compute cosine similarity between two embedding vectors.",
            "Implement a simple chunking algorithm for splitting documents into overlapping segments.",
        ],
        "technical": [
            "Explain the transformer architecture and how self-attention works.",
            "What is Retrieval-Augmented Generation (RAG) and what problems does it solve?",
            "Explain the concept of prompt engineering and best practices for effective prompts.",
            "What are the differences between fine-tuning and few-shot learning?",
            "Explain the challenges of hallucination in LLMs and mitigation strategies.",
        ],
    },
    "software-development": {
        "coding": [
            "Implement a function to reverse a linked list.",
            "Write a function to find the longest palindromic substring.",
            "Implement a Least Recently Used (LRU) cache.",
            "Write a function to merge k sorted linked lists.",
            "Implement a binary search tree with insert, search, and delete operations.",
        ],
        "technical": [
            "Explain the SOLID principles and give an example of each.",
            "What is the difference between a process and a thread?",
            "Explain the CAP theorem and its implications for distributed systems.",
            "What are design patterns? Explain the Observer and Strategy patterns.",
            "How would you design a URL shortening service at scale?",
        ],
    },
    "web-development": {
        "coding": [
            "Implement a debounce function in JavaScript.",
            "Write a function to deep clone an object without using JSON methods.",
            "Implement a simple virtual DOM diffing algorithm.",
            "Write a function to implement a rate limiter.",
            "Implement a basic HTTP client with retry logic.",
        ],
        "technical": [
            "Explain the difference between server-side rendering and client-side rendering.",
            "What is the event loop in JavaScript and how does it work?",
            "Explain RESTful API design principles and best practices.",
            "What are the differences between SQL and NoSQL databases?",
            "Explain the concept of middleware in web frameworks.",
        ],
    },
    "cybersecurity": {
        "coding": [
            "Implement a function to detect SQL injection patterns in a string.",
            "Write a basic port scanner that checks common ports on a host.",
            "Implement a simple Caesar cipher encryption and decryption function.",
            "Write a function to validate and sanitize user input for XSS prevention.",
            "Implement a basic hash function for password storage with salting.",
        ],
        "technical": [
            "Explain the OWASP Top 10 vulnerabilities and how to mitigate them.",
            "What is the difference between symmetric and asymmetric encryption?",
            "Explain the CIA triad and its importance in information security.",
            "What is a man-in-the-middle attack and how can it be prevented?",
            "Explain the concept of zero-trust architecture.",
        ],
    },
}


def generate_questions(profile_id: str, difficulty: Difficulty) -> list[Question]:
    templates = QUESTION_TEMPLATES.get(profile_id, QUESTION_TEMPLATES["software-development"])
    difficulty_label = difficulty.value.capitalize()
    questions: list[Question] = []

    for i in range(10):
        is_coding = i % 2 == 0
        pool = templates["coding"] if is_coding else templates["technical"]
        question_text = pool[i % len(pool)]

        questions.append(
            Question(
                id=f"q-{i + 1}",
                question_number=i + 1,
                question_type=QuestionType.coding if is_coding else QuestionType.technical,
                question_text=f"[{difficulty_label}] {question_text}",
            )
        )

    return questions
