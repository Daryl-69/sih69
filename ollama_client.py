import requests
import json
import logging

# Get the same logger instance as the main app
logger = logging.getLogger(__name__)

def get_ollama_response(prompt: str, model: str = "llama3") -> str:
    """
    Sends a prompt to the Ollama server and gets a response.

    Args:
        prompt: The complete prompt to send to the model.
        model: The name of the model to use in Ollama (e.g., 'llama3').

    Returns:
        The text response from the model, or an error message.
    """
    ollama_url = "http://localhost:11434/api/generate"
    
    # The payload to send to the Ollama API
    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False  # We want the full response at once
    }
    
    logger.info(f"Sending prompt to Ollama model '{model}': '{prompt[:100]}...'")
    
    try:
        # Make the POST request to the Ollama server
        response = requests.post(ollama_url, json=payload, timeout=120) # 120-second timeout
        response.raise_for_status()  # Raise an exception for bad status codes (like 404 or 500)
        
        # Parse the JSON response from Ollama
        response_json = response.json()
        
        # Extract the actual text content from the 'response' key
        ai_response = response_json.get("response", "Error: 'response' key not found in Ollama output.")
        logger.info(f"Received response from Ollama: '{ai_response[:100]}...'")
        
        return ai_response.strip()

    except requests.exceptions.RequestException as e:
        logger.error(f"❌ Critical error connecting to Ollama at {ollama_url}: {e}")
        return (
            "I'm sorry, I'm having trouble connecting to my core AI services. "
            "Please ensure the Ollama server is running and accessible."
        )
    except json.JSONDecodeError as e:
        logger.error(f"❌ Failed to decode JSON response from Ollama: {e}")
        return "I'm sorry, I received an invalid response from my AI services."
