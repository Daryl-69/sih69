#!/usr/bin/env python3

import os
import sys

def main():
    print("🚀 Starting Enhanced Mental Health Chatbot with Ollama...")
    print("=" * 60)
    
    # Check if virtual environment is recommended
    if not hasattr(sys, 'real_prefix') and not (hasattr(sys, 'base_prefix') and sys.base_prefix != sys.prefix):
        print("💡 Tip: Consider using a virtual environment:")
        print("   python -m venv venv")
        print("   source venv/bin/activate  # On Windows: venv\\Scripts\\activate")
        print("   pip install -r requirements.txt")
        print()

    try:
        # Try to use fixed files first, fallback to originals
        try:
            print("🔄 Loading enhanced components with fixes...")
            
            # Replace imports in the main chatbot file
            import shutil
            if os.path.exists('ollama_integration_fixed.py'):
                shutil.copy('ollama_integration_fixed.py', 'ollama_integration.py')
                print("✅ Using fixed Ollama integration")
            
            if os.path.exists('nlu_processor_fixed.py'):
                shutil.copy('nlu_processor_fixed.py', 'nlu_processor.py')
                print("✅ Using fixed NLU processor")
                
        except Exception as e:
            print(f"⚠️ Could not apply fixes: {e}")
        
        from chatbot import app
        print("✅ All components loaded successfully!")
        print("🌐 Starting server...")
        print("📍 Access the chatbot at: http://127.0.0.1:5000")
        print("📍 Health check: http://127.0.0.1:5000/v1/health")
        print("📍 Sample user: STU000001 / password123")
        print()
        app.run(host='127.0.0.1', port=5000, debug=True)
        
    except ImportError as e:
        print(f"❌ Import error: {e}")
        print("💡 Try running setup first: python setup_script_fixed.py --full-setup")
        sys.exit(1)
    except Exception as e:
        print(f"❌ Startup error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()