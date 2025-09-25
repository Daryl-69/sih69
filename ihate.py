    def generate_response(self,
                      nlu_understanding: Dict[str, Any],
                      user_message: str,
                      user_id: str,
                      conversation_memory=None,
                      response_options: Dict[str, Any] = None, ollama_client=None) -> Dict[str, Any]:
        """
        Generate comprehensive, personalized response using Ollama Llama 3 when available,
        with fallback to rule-based responses for safety."""
        with self._lock:
            intent = nlu_understanding['primary_intent']
            confidence = nlu_understanding['confidence']
            severity = nlu_understanding['severity_score']
            emotional_state = nlu_understanding['emotional_state']
            conversation_stage = nlu_understanding['conversation_stage']
            urgency_level = nlu_understanding['urgency_level']
            requires_immediate_help = nlu_understanding.get('requires_immediate_help', False)

        if requires_immediate_help or intent == 'crisis_situation':
            return self._generate_crisis_response(nlu_understanding, user_id)

        user_state = self._get_user_state(user_id)
        
        # --- LOGIC TO HANDLE CONVERSATION FLOW ---
        
        is_follow_up_due = self._is_method_feedback(user_message, conversation_memory, user_id)

        if is_follow_up_due and severity > 0.5 and intent not in ['help_seeking', 'general_support']:
            self.logger.info("User shared new high-severity info. Prioritizing that over method follow-up.")
            updated_stage = 'understanding'
        elif is_follow_up_due:
            self.logger.info("Processing user feedback on a previous method.")
            return self._generate_method_feedback_response(user_message, user_id, nlu_understanding, conversation_memory)
        else:
            # THIS IS THE CALL THAT WAS CAUSING THE ERROR. IT IS NOW FIXED.
            updated_stage = self._update_conversation_stage(
                conversation_stage, user_state, nlu_understanding, user_message, conversation_memory
            )

        # --- END OF FLOW LOGIC ---

        llama_response = None
        if ollama_llama3.is_available and intent not in ['crisis_situation', 'inappropriate_content']:
            try:
                context_history = self._build_conversation_context(conversation_memory, user_id)
                llama_response = ollama_llama3.generate_mental_health_response(
                    user_message=user_message,
                    user_intent=intent,
                    conversation_stage=updated_stage,
                    severity_score=severity,
                    context_history=context_history,
                    emotional_state=emotional_state.get('primary_emotion', 'neutral'),
                    urgency_level=urgency_level
                )
                if llama_response:
                    self.logger.info(f"✅ Generated Llama 3 response for {user_id}")
            except Exception as e:
                self.logger.warning(f"⚠️ Llama 3 response generation failed: {e}")

        if not llama_response:
            self.logger.info(f"Using fallback rule-based response for {user_id}")
            response_data = self._generate_stage_appropriate_response(
                updated_stage, intent, nlu_understanding, user_state, conversation_memory
            )
        else:
            response_data = {
                'response': llama_response,
                'provides_concrete_help': self._response_provides_help(llama_response),
            }

        personalized_response = self._apply_personalization(
            response_data, user_state, nlu_understanding, response_options
        )

        if self._should_suggest_professional_help(nlu_understanding, user_state, conversation_memory):
            referral_info = self._generate_professional_referral(
                intent, nlu_understanding, conversation_memory, user_id
            )
            if referral_info:
                personalized_response['professional_referral'] = referral_info
                personalized_response['response'] += f"\n\n{referral_info['referral_text']}"

        self._update_user_state(user_id, updated_stage, personalized_response, nlu_understanding)

        personalized_response.update({
            'intent_addressed': intent,
            'conversation_stage': updated_stage,
            'severity_addressed': severity,
            'emotional_state_addressed': emotional_state.get('primary_emotion', 'neutral'),
            'llama_enhanced': llama_response is not None,
            'timestamp': datetime.now().isoformat()
        })
        return personalized_response

#chatbot.py
@app.route("/v1/predict", methods=["POST"])
def predict():
    """
    Enhanced conversation prediction with Ollama Llama 3 integration
    Main endpoint that handles all user interactions with AI enhancement
    """
    # Check if AI components are available
    if not all([nlu_processor, response_generator, conversation_memory, crisis_detector]):
        return jsonify({
            "response": "I'm experiencing technical difficulties right now. Please try again in a moment, or contact emergency services at 911 if this is urgent.",
            "error": True,
            "system_status": system_status,
            "fallback_resources": {
                "crisis_hotline": "988",
                "emergency": "911",
                "crisis_text": "Text HOME to 741741"
            }
        }), 503
    
    data = {}
    try:
        start_time = time.time()
        update_system_state('predict')
        
        data = request.get_json()
        if not data:
            return jsonify({"error": "No data provided in request."}), 400
        
        user_message = data.get("message", "").strip()
        user_id_str = data.get("userId", "").strip()
        context = data.get("context", {})
        
        if not user_id_str or not user_message:
            return jsonify({"error": "Both userId and message are required."}), 400
        
        if len(user_message) > 2000:
            return jsonify({"error": "Message too long. Please keep messages under 2000 characters."}), 400
        
        # Find user in database
        with app.app_context():
            current_user = User.query.filter_by(student_id=user_id_str, is_active=True).first()
            if not current_user:
                return jsonify({
                    "error": "User not found. Please log in again.",
                    "login_required": True
                }), 401
        
        logger.info(f"🔄 Processing message from {user_id_str}: '{user_message[:50]}...'")
        
       # --- FIX START: Gather and pass conversation history to NLU ---
        
        # Get the last 4 turns of history from conversation memory for context
        history_turns = conversation_memory.conversation_history.get(current_user.student_id, [])
        
        # Format the history with role and content for the NLU processor
        nlu_history = []
        for turn in history_turns[-4:]: # Use the last 4 turns (2 user, 2 bot)
            nlu_history.append({'role': 'user', 'content': turn.user_message, 'intent': turn.intent})
            nlu_history.append({'role': 'assistant', 'content': turn.bot_response, 'intent': turn.intent})

        # Step 1: Enhanced NLU Processing with Full Context
        nlu_understanding = nlu_processor.understand_user_intent(
            user_message, 
            conversation_history=nlu_history
        )
        
        # --- FIX END ---
        
        # Step 2: Crisis Detection
        recent_conversation = [turn.user_message for turn in 
                             ConversationTurn.query.filter_by(user_id=current_user.id)
                             .order_by(ConversationTurn.timestamp.desc()).limit(10).all()]
        
        crisis_analysis = crisis_detector.detect_crisis_with_context(
            user_message, conversation_history=recent_conversation
        )
        
        logger.info(f"🔍 Crisis Analysis: {crisis_analysis['is_crisis']} "
                   f"(level: {crisis_analysis['risk_level']}, score: {crisis_analysis['crisis_score']:.2f})")
        
        # Step 3: Handle Crisis Situations
        if crisis_analysis['is_crisis'] and crisis_analysis['risk_level'] in ['high', 'crisis']:
            crisis_response = response_generator._generate_crisis_response(nlu_understanding, user_id_str)
            serializable_response = convert_numpy_types(crisis_response)
            return jsonify(serializable_response)
        
        # Step 4: Enhanced Response Generation with Ollama
        response_data = response_generator.generate_response(
            nlu_understanding=nlu_understanding,
            user_message=user_message,
            user_id=user_id_str,
            conversation_memory=conversation_memory,
            response_options=context,
            ollama_client=ollama_llama3
        )
        # --- ADD THIS CLEANUP SAFETY NET ---
        if 'response' in response_data and response_data['response']:
            response_data['response'] = clean_ai_response(response_data['response'])
        # ------------------------------------
        
        # Step 5: Intelligent Method Suggestions
        logger.debug("Step 5: Method Suggestions...")
        method_suggested = None
        method_info = None
        method_suggestion = None
        
        if (response_data.get('provides_concrete_help') and 
            nlu_understanding['primary_intent'] not in ['general_support', 'help_seeking'] and 
            nlu_understanding['severity_score'] > 0.3):
            
            method_suggestion = conversation_memory.suggest_method(
                user_id_str,
                nlu_understanding['primary_intent'],
                nlu_understanding['severity_score'],
                context=context
            )
            
            if method_suggestion:
                method_suggested = method_suggestion['method_id']
                method_info = method_suggestion
                logger.info(f"🛠️ Method suggested: {method_suggested}")
                
                # Add method to response if appropriate stage
                if response_data['conversation_stage'] in ['method_suggestion', 'gentle_help_offering']:
                    method_instructions = method_suggestion['method_data']
                    response_data['method_suggested'] = method_suggested
                    response_data['method_instructions'] = method_instructions
        
        # Step 6: Professional Help Assessment and Referral
        logger.debug("Step 6: Professional Help Assessment...")
        counselor_referral = None
        
        should_refer_counselor = (
            nlu_understanding['severity_score'] > 0.6 and 
            current_user.total_conversations > 3 and 
            current_user.counselor_referral_status == 'none'
        ) or (
            current_user.effective_methods_count < current_user.methods_tried_count and 
            current_user.methods_tried_count > 2
        )
        
        # Only suggest a counselor at an appropriate conversational moment
        appropriate_stages_for_referral = ['gentle_help_offering', 'ongoing_support', 'professional_referral']
        
        if (should_refer_counselor and not method_suggestion and 
            response_data['conversation_stage'] in appropriate_stages_for_referral):
            
            logger.info(f"🏥 Generating counselor referral for {user_id_str}")
            
            counselor_recommendation = conversation_memory.get_counselor_recommendation(user_id_str)
            counselor_info = counselor_recommendation['counselor']
            referral_info = counselor_recommendation['referral_info']
            
            # Create counselor referral response
            referral_text = (
                f"\n\n**Professional Support Recommendation**\n\n"
                f"Based on our conversations, I think working with **{counselor_info['name']}** "
                f"could provide you with additional support and specialized techniques.\n\n"
                f"**Why I recommend them:** {referral_info['why_recommended']}\n\n"
                f"**What you can expect:** {referral_info['what_to_expect']}\n\n"
                f"**Next steps:** {', '.join(referral_info['next_steps'][:3])}\n\n"
                f"Would you like me to provide more information about how to get started with professional counseling?"
            )
            
            response_data['response'] += f"\n\n---{referral_text}"
            
            # Track referral in database
            counselor_interaction = CounselorInteraction(
                user_id=current_user.id,
                counselor_id=counselor_info['id'],
                counselor_name=counselor_info['name'],
                referral_reason=f"Severity: {nlu_understanding['severity_score']:.2f}, {current_user.total_conversations} conversations",
                referral_urgency=counselor_recommendation['referral_urgency']
            )
            
            counselor_interaction.set_specialties(counselor_info['specialties'])
            counselor_interaction.set_matched_concerns(nlu_understanding.get('user_needs', []))
            
            db.session.add(counselor_interaction)
            
            # Update user referral status
            current_user.counselor_referral_status = 'suggested'
            current_user.referral_date = datetime.now()
            
            counselor_referral = counselor_recommendation
            update_system_state('predict', professional_referrals=1)
        
        # Step 7: Save Comprehensive Conversation Turn to Database
        logger.debug("Step 7: Saving Conversation Turn...")
        
        conversation_turn = ConversationTurn(
            user_id=current_user.id,
            user_message=user_message,
            bot_response=response_data['response'],
            detected_intent=nlu_understanding['primary_intent'],
            intent_confidence=nlu_understanding['confidence'],
            severity_score=nlu_understanding['severity_score'],
            emotional_state=nlu_understanding['emotional_state'].get('primary_emotion', 'neutral'),
            emotional_intensity=nlu_understanding['emotional_state'].get('intensity', 0.0),
            is_crisis=crisis_analysis['is_crisis'],
            crisis_level=crisis_analysis['crisis_score'],
            crisis_risk_level=crisis_analysis['risk_level'],
            conversation_stage=response_data['conversation_stage'],
            response_type=response_data.get('intent_addressed'),
            provides_concrete_help=response_data.get('provides_concrete_help', False),
            method_suggested=method_suggested,
            is_follow_up=response_data.get('is_follow_up', False),
            urgency_level=nlu_understanding['urgency_level'],
            response_time_ms=int((time.time() - start_time) * 1000)
        )
        
        conversation_turn.set_context_entities(nlu_understanding['context_entities'])
        conversation_turn.set_user_needs(nlu_understanding['user_needs'])
        
        db.session.add(conversation_turn)
        
        # Step 8: Update User Profile Comprehensively
        logger.debug("Step 8: Updating User Profile...")
        
        current_user.total_conversations += 1
        current_user.current_conversation_stage = response_data['conversation_stage']
        current_user.current_risk_level = (crisis_analysis['risk_level'] if crisis_analysis['is_crisis'] 
                                         else current_user.current_risk_level)
        
        # Update severity tracking
        if not current_user.first_severity_score:
            current_user.first_severity_score = nlu_understanding['severity_score']
        current_user.latest_severity_score = nlu_understanding['severity_score']
        
        # Calculate and update average severity
        all_turns = ConversationTurn.query.filter_by(user_id=current_user.id).all()
        if all_turns:
            current_user.average_severity_score = sum(turn.severity_score for turn in all_turns) / len(all_turns)
        
        # Update primary concerns
        concerns = current_user.get_primary_concerns()
        intent = nlu_understanding['primary_intent']
        if intent not in concerns and intent not in ['general_support', 'help_seeking']:
            concerns.append(intent)
            current_user.set_primary_concerns(concerns[-5:])  # Keep top 5
        
        # Update improvement trend
        if len(all_turns) > 5:
            recent_scores = [turn.severity_score for turn in all_turns[-5:]]
            early_scores = [turn.severity_score for turn in all_turns[:5]]
            
            if sum(recent_scores) < sum(early_scores):
                current_user.improvement_trend = 'improving'
            elif sum(recent_scores) > sum(early_scores):
                current_user.improvement_trend = 'declining'
            else:
                current_user.improvement_trend = 'stable'
        
        # Update method tracking
        if method_suggested:
            current_user.methods_tried_count += 1
            current_user.current_method = method_suggested
            
            # Set method check due date
            method_data = conversation_memory.method_library.get(method_suggested, {})
            check_in_days = method_data.get('check_in_days', 7)
            current_user.method_check_due = datetime.now() + timedelta(days=check_in_days)
        
        db.session.commit()
        
        # Step 9: Add to Memory System
        logger.debug("Step 9: Adding to Memory System...")
        
        conversation_memory.add_conversation_turn(
            user_id=user_id_str,
            user_message=user_message,
            bot_response=response_data['response'],
            nlu_data=nlu_understanding,
            response_data=response_data
        )
        conversation_memory.save_memory()
        
        # Step 10: Prepare Comprehensive Enhanced Response
        with app.app_context():
            current_user = User.query.filter_by(student_id=user_id_str, is_active=True).first()
            
            enhanced_response = {
                **response_data,
                'analysis': {
                    'intent': nlu_understanding['primary_intent'],
                    'confidence': nlu_understanding['confidence'],
                    'severity': nlu_understanding['severity_score'],
                    'emotional_state': nlu_understanding.get('emotional_state', {}).get('primary_emotion', 'neutral'),
                    'emotional_intensity': nlu_understanding.get('emotional_state', {}).get('intensity', 0.0),
                    'urgency': nlu_understanding['urgency_level'],
                    'crisis_detected': crisis_analysis['is_crisis'],
                    'crisis_level': crisis_analysis['risk_level'],
                    'crisis_score': crisis_analysis['crisis_score'],
                    'in_scope': nlu_understanding.get('in_scope', True),
                    'llama_analysis_used': nlu_understanding.get('ollama_analysis_used', False)
                },
                'user_progress': {
                    'total_conversations': current_user.total_conversations
                },
                'system_info': {
                    'response_time_ms': int((time.time() - start_time) * 1000),
                    'ollama_available': ollama_llama3.is_available,
                }
            }
            
            serializable_response = convert_numpy_types(enhanced_response)
            return jsonify(serializable_response)
    
    except Exception as e:
        logger.error(f"❌ Error in predict for user {data.get('userId', 'unknown')}: {str(e)}")
        logger.error(traceback.format_exc())
        update_system_state('predict', success=False)
        
        error_response = {
            "response": "I apologize, but I'm having some technical difficulties right now. Please try again in a moment, or contact emergency services at 911 if this is urgent.",
            "error": True,
            "error_type": "processing_error",
            "fallback_resources": {
                "crisis_hotline": "988",
                "emergency": "911",
                "crisis_text": "Text HOME to 741741"
            }
        }
        
        serializable_error = convert_numpy_types(error_response)
        return jsonify(serializable_error), 500
    
#ko.py
    def generate_response(self,
                      nlu_understanding: Dict[str, Any],
                      user_message: str,
                      user_id: str,
                      conversation_memory=None,
                      response_options: Dict[str, Any] = None, ollama_client=None) -> Dict[str, Any]:
        """
        DEFINITIVE FIX #2: Resolves the UnboundLocalError by initializing referral_info.
        This version is based on the user's original file structure to ensure stability.
        """
        with self._lock:
            intent = nlu_understanding['primary_intent']
            severity = nlu_understanding['severity_score']
            emotional_state = nlu_understanding['emotional_state']
            urgency_level = nlu_understanding['urgency_level']
            requires_immediate_help = nlu_understanding.get('requires_immediate_help', False)

            if requires_immediate_help or intent == 'crisis_situation':
                return self._generate_crisis_response(nlu_understanding, user_id)

            user_state = self._get_user_state(user_id)
            current_stage = user_state.get('current_stage', 'initial_contact')

        # Determine the next stage of the conversation
            updated_stage = self._update_conversation_stage(
                current_stage, user_state, nlu_understanding, user_message, conversation_memory
                )

            llama_response = None
            response_data = {}
        
        # --- THIS IS THE FIX ---
        # Initialize referral_info to None to prevent the UnboundLocalError
            referral_info = None
        # ---------------------

        # AI-Enhanced Response Path
            if ollama_client and ollama_client.is_available and intent not in ['inappropriate_content']:
                try:
                    context_history = self._build_conversation_context(conversation_memory, user_id)
                    llama_response = ollama_client.generate_mental_health_response(
                    user_message=user_message, user_intent=intent, conversation_stage=updated_stage,
                    severity_score=severity, context_history=context_history,
                    emotional_state=emotional_state.get('primary_emotion', 'neutral'),
                    urgency_level=urgency_level
                )
                    if llama_response:
                        self.logger.info(f"✅ Generated Llama 3 response for {user_id}")
                    response_data['response'] = llama_response
                except Exception as e:
                    self.logger.warning(f"⚠️ Llama 3 response generation failed: {e}")
                    llama_response = None

        # Rule-Based Fallback Path
                if not llama_response:
                    self.logger.info(f"Using fallback rule-based response for {user_id}")
                    response_data = self._generate_stage_appropriate_response(
                        updated_stage, intent, nlu_understanding, user_state, conversation_memory
                        )
        
        # Post-Generation Processing
                personalized_response = self._apply_personalization(
                    response_data, user_state, nlu_understanding, response_options
                    )

        # Suggest professional help if needed
                if self._should_suggest_professional_help(nlu_understanding, user_state, conversation_memory):
                    referral_info = self._generate_professional_referral(intent, nlu_understanding, conversation_memory, user_id)
        
        # Now this check is safe because referral_info is guaranteed to exist
                if referral_info:
                    personalized_response['professional_referral'] = referral_info
                    personalized_response['response'] += f"\\n\\n{referral_info['referral_text']}"

        # Update user state and build the final response
                self._update_user_state(user_id, updated_stage, personalized_response, nlu_understanding)

                personalized_response.update({
            'intent_addressed': intent,
            'conversation_stage': updated_stage,
            'severity_addressed': severity,
            'emotional_state_addressed': emotional_state.get('primary_emotion', 'neutral'),
            'llama_enhanced': llama_response is not None,
            'timestamp': datetime.now().isoformat()
        })   
                return personalized_response
            

    def _generate_stage_appropriate_response(self, stage: str, intent: str,
                                             nlu_understanding: Dict[str, Any],
                                             user_state: Dict[str, Any],
                                             conversation_memory) -> Dict[str, Any]:
        """Generate response appropriate for the conversation stage and intent"""
        # --- FIX START: Add handler for the new out_of_scope intent ---
        if intent == 'out_of_scope':
            return {
            'response': "I am a mental health support assistant. My purpose is to help with emotional wellbeing. How are you feeling today?",
            'conversation_stage': 'initial_contact', # Reset the stage
            'provides_support': False
        }
    # --- FIX END ---
        if stage == 'initial_contact':
            return self._generate_initial_contact_response(intent, nlu_understanding)
        elif stage == 'understanding':
            return self._generate_understanding_response(intent, nlu_understanding)
        elif stage == 'trust_building':
            return self._generate_trust_building_response(nlu_understanding, user_state)
        elif stage == 'gentle_help_offering':
            return self._generate_help_offering_response(intent, nlu_understanding, user_state)
        elif stage == 'method_suggestion':
            return self._generate_method_suggestion_response(intent, nlu_understanding, user_state, conversation_memory)
        elif stage == 'method_follow_up':
            return self._generate_method_follow_up_response(user_state, conversation_memory)
        elif stage == 'ongoing_support':
            return self._generate_ongoing_support_response(nlu_understanding, user_state)
        elif stage == 'professional_referral':
            return self._generate_professional_referral_response(intent, nlu_understanding, user_state)
        else:
            return self._generate_supportive_fallback_response(nlu_understanding)

    #html
            // --- THIS IS THE NEW VERSION OF THE FUNCTION ---
            async function sendMessage() {
                const input = document.getElementById('chatInput');
                const userMessage = input.value.trim();
                if (!userMessage) return;

                addMessage(userMessage, 'user');
                input.value = '';
                
                const typingIndicator = document.getElementById('typing-indicator');
                typingIndicator.classList.remove('hidden');

                try {
                    const response = await fetch(`${API_BASE_URL}/predict`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            message: userMessage,
                            userId: user.studentId
                        })
                    });

                    if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
                    const data = await response.json();

                    // Check the analysis object from the backend for the crisis flag
                    const isCrisis = data.analysis && data.analysis.crisis_detected === true;

                    // Pass the crisis flag to the addMessage function
                    addMessage(data.response, 'bot', isCrisis);

                } catch (error) {
                    console.error("Chat Error:", error);
                    addMessage("I'm sorry, I'm having trouble connecting right now.", 'bot');
                } finally {
                    typingIndicator.classList.add('hidden');
                }
            }
            
            // (in index.html <script> block)

            // --- REPLACE this function ---
            function addMessage(text, sender, isCrisis = false) {
                const messagesContainer = document.getElementById('chatMessages');
                const msgDiv = document.createElement('div');
                msgDiv.className = `message ${sender}-message`;

                // Set the inner HTML first
                msgDiv.innerHTML = `<div class="message-content"><p>${text.replace(/\n/g, '<br>')}</p></div><span class="message-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>`;
                
                // NOW, find the content bubble and add the crisis class if needed
                if (isCrisis) {
                    const contentDiv = msgDiv.querySelector('.message-content');
                    if (contentDiv) {
                        contentDiv.classList.add('crisis-message');
                    }
                }

                messagesContainer.insertBefore(msgDiv, document.getElementById('typing-indicator'));
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }


#backup latest chatbot.py


@app.route("/v1/predict", methods=["POST"])
def predict():
    """
    Enhanced conversation prediction with Ollama Llama 3 integration
    Main endpoint that handles all user interactions with AI enhancement
    """
    # Check if AI components are available
    if not all([nlu_processor, response_generator, conversation_memory, crisis_detector]):
        return jsonify({
            "response": "I'm experiencing technical difficulties right now. Please try again in a moment, or contact emergency services at 911 if this is urgent.",
            "error": True,
            "system_status": system_status,
            "fallback_resources": {
                "crisis_hotline": "988",
                "emergency": "911",
                "crisis_text": "Text HOME to 741741"
            }
        }), 503
    
    data = {}
    try:
        start_time = time.time()
        update_system_state('predict')
        
        data = request.get_json()
        if not data:
            return jsonify({"error": "No data provided in request."}), 400
        
        user_message = data.get("message", "").strip()
        user_id_str = data.get("userId", "").strip()
        context = data.get("context", {})
        
        if not user_id_str or not user_message:
            return jsonify({"error": "Both userId and message are required."}), 400
        
        if len(user_message) > 2000:
            return jsonify({"error": "Message too long. Please keep messages under 2000 characters."}), 400
        
        # Find user in database
        with app.app_context():
            current_user = User.query.filter_by(student_id=user_id_str, is_active=True).first()
            if not current_user:
                return jsonify({
                    "error": "User not found. Please log in again.",
                    "login_required": True
                }), 401
        
        logger.info(f"🔄 Processing message from {user_id_str}: '{user_message[:50]}...'")
        
       # --- FIX START: Gather and pass conversation history to NLU ---
        
        # Get the last 4 turns of history from conversation memory for context
        history_turns = conversation_memory.conversation_history.get(current_user.student_id, [])
        
        # Format the history with role and content for the NLU processor
        nlu_history = []
        for turn in history_turns[-4:]: # Use the last 4 turns (2 user, 2 bot)
            nlu_history.append({'role': 'user', 'content': turn.user_message, 'intent': turn.intent})
            nlu_history.append({'role': 'assistant', 'content': turn.bot_response, 'intent': turn.intent})

        # Step 1: Enhanced NLU Processing with Full Context
        nlu_understanding = nlu_processor.understand_user_intent(
            user_message, 
            conversation_history=nlu_history
        )
        
        # --- FIX END ---
        
        # Step 2: Crisis Detection
        recent_conversation = [turn.user_message for turn in 
                             ConversationTurn.query.filter_by(user_id=current_user.id)
                             .order_by(ConversationTurn.timestamp.desc()).limit(10).all()]
        
        crisis_analysis = crisis_detector.detect_crisis_with_context(
            user_message, conversation_history=recent_conversation
        )
        
        logger.info(f"🔍 Crisis Analysis: {crisis_analysis['is_crisis']} "
                   f"(level: {crisis_analysis['risk_level']}, score: {crisis_analysis['crisis_score']:.2f})")
        
        # Step 3: Handle Crisis Situations
        if crisis_analysis['is_crisis'] and crisis_analysis['risk_level'] in ['high', 'crisis']:
            crisis_response = response_generator._generate_crisis_response(nlu_understanding, user_id_str)
            serializable_response = convert_numpy_types(crisis_response)
            return jsonify(serializable_response)
        
        # Step 4: Enhanced Response Generation with Ollama
        response_data = response_generator.generate_response(
            nlu_understanding=nlu_understanding,
            user_message=user_message,
            user_id=user_id_str,
            conversation_memory=conversation_memory,
            response_options=context,
            ollama_client=ollama_llama3
        )
        # --- ADD THIS CLEANUP SAFETY NET ---
        if 'response' in response_data and response_data['response']:
            response_data['response'] = clean_ai_response(response_data['response'])
        # ------------------------------------
        
        # Step 5: Intelligent Method Suggestions
        logger.debug("Step 5: Method Suggestions...")
        method_suggested = None
        method_info = None
        method_suggestion = None
        
        if (response_data.get('provides_concrete_help') and 
            nlu_understanding['primary_intent'] not in ['general_support', 'help_seeking'] and 
            nlu_understanding['severity_score'] > 0.3):
            
            method_suggestion = conversation_memory.suggest_method(
                user_id_str,
                nlu_understanding['primary_intent'],
                nlu_understanding['severity_score'],
                context=context
            )
            
            if method_suggestion:
                method_suggested = method_suggestion['method_id']
                method_info = method_suggestion
                logger.info(f"🛠️ Method suggested: {method_suggested}")
                
                # Add method to response if appropriate stage
                if response_data['conversation_stage'] in ['method_suggestion', 'gentle_help_offering']:
                    method_instructions = method_suggestion['method_data']
                    response_data['method_suggested'] = method_suggested
                    response_data['method_instructions'] = method_instructions
        
        # Step 6: Professional Help Assessment and Referral
        logger.debug("Step 6: Professional Help Assessment...")
        counselor_referral = None
        
        should_refer_counselor = (
            nlu_understanding['severity_score'] > 0.6 and 
            current_user.total_conversations > 3 and 
            current_user.counselor_referral_status == 'none'
        ) or (
            current_user.effective_methods_count < current_user.methods_tried_count and 
            current_user.methods_tried_count > 2
        )
        
        # Only suggest a counselor at an appropriate conversational moment
        appropriate_stages_for_referral = ['gentle_help_offering', 'ongoing_support', 'professional_referral']
        
        if (should_refer_counselor and not method_suggestion and 
            response_data['conversation_stage'] in appropriate_stages_for_referral):
            
            logger.info(f"🏥 Generating counselor referral for {user_id_str}")
            
            counselor_recommendation = conversation_memory.get_counselor_recommendation(user_id_str)
            counselor_info = counselor_recommendation['counselor']
            referral_info = counselor_recommendation['referral_info']
            
            # Create counselor referral response
            referral_text = (
                f"\n\n**Professional Support Recommendation**\n\n"
                f"Based on our conversations, I think working with **{counselor_info['name']}** "
                f"could provide you with additional support and specialized techniques.\n\n"
                f"**Why I recommend them:** {referral_info['why_recommended']}\n\n"
                f"**What you can expect:** {referral_info['what_to_expect']}\n\n"
                f"**Next steps:** {', '.join(referral_info['next_steps'][:3])}\n\n"
                f"Would you like me to provide more information about how to get started with professional counseling?"
            )
            
            response_data['response'] += f"\n\n---{referral_text}"
            
            # Track referral in database
            counselor_interaction = CounselorInteraction(
                user_id=current_user.id,
                counselor_id=counselor_info['id'],
                counselor_name=counselor_info['name'],
                referral_reason=f"Severity: {nlu_understanding['severity_score']:.2f}, {current_user.total_conversations} conversations",
                referral_urgency=counselor_recommendation['referral_urgency']
            )
            
            counselor_interaction.set_specialties(counselor_info['specialties'])
            counselor_interaction.set_matched_concerns(nlu_understanding.get('user_needs', []))
            
            db.session.add(counselor_interaction)
            
            # Update user referral status
            current_user.counselor_referral_status = 'suggested'
            current_user.referral_date = datetime.now()
            
            counselor_referral = counselor_recommendation
            update_system_state('predict', professional_referrals=1)
        
        # Step 7: Save Comprehensive Conversation Turn to Database
        logger.debug("Step 7: Saving Conversation Turn...")
        
        conversation_turn = ConversationTurn(
            user_id=current_user.id,
            user_message=user_message,
            bot_response=response_data['response'],
            detected_intent=nlu_understanding['primary_intent'],
            intent_confidence=nlu_understanding['confidence'],
            severity_score=nlu_understanding['severity_score'],
            emotional_state=nlu_understanding['emotional_state'].get('primary_emotion', 'neutral'),
            emotional_intensity=nlu_understanding['emotional_state'].get('intensity', 0.0),
            is_crisis=crisis_analysis['is_crisis'],
            crisis_level=crisis_analysis['crisis_score'],
            crisis_risk_level=crisis_analysis['risk_level'],
            conversation_stage=response_data['conversation_stage'],
            response_type=response_data.get('intent_addressed'),
            provides_concrete_help=response_data.get('provides_concrete_help', False),
            method_suggested=method_suggested,
            is_follow_up=response_data.get('is_follow_up', False),
            urgency_level=nlu_understanding['urgency_level'],
            response_time_ms=int((time.time() - start_time) * 1000)
        )
        
        conversation_turn.set_context_entities(nlu_understanding['context_entities'])
        conversation_turn.set_user_needs(nlu_understanding['user_needs'])
        
        db.session.add(conversation_turn)
        
        # Step 8: Update User Profile Comprehensively
        logger.debug("Step 8: Updating User Profile...")
        
        current_user.total_conversations += 1
        current_user.current_conversation_stage = response_data['conversation_stage']
        current_user.current_risk_level = (crisis_analysis['risk_level'] if crisis_analysis['is_crisis'] 
                                         else current_user.current_risk_level)
        
        # Update severity tracking
        if not current_user.first_severity_score:
            current_user.first_severity_score = nlu_understanding['severity_score']
        current_user.latest_severity_score = nlu_understanding['severity_score']
        
        # Calculate and update average severity
        all_turns = ConversationTurn.query.filter_by(user_id=current_user.id).all()
        if all_turns:
            current_user.average_severity_score = sum(turn.severity_score for turn in all_turns) / len(all_turns)
        
        # Update primary concerns
        concerns = current_user.get_primary_concerns()
        intent = nlu_understanding['primary_intent']
        if intent not in concerns and intent not in ['general_support', 'help_seeking']:
            concerns.append(intent)
            current_user.set_primary_concerns(concerns[-5:])  # Keep top 5
        
        # Update improvement trend
        if len(all_turns) > 5:
            recent_scores = [turn.severity_score for turn in all_turns[-5:]]
            early_scores = [turn.severity_score for turn in all_turns[:5]]
            
            if sum(recent_scores) < sum(early_scores):
                current_user.improvement_trend = 'improving'
            elif sum(recent_scores) > sum(early_scores):
                current_user.improvement_trend = 'declining'
            else:
                current_user.improvement_trend = 'stable'
        
        # Update method tracking
        if method_suggested:
            current_user.methods_tried_count += 1
            current_user.current_method = method_suggested
            
            # Set method check due date
            method_data = conversation_memory.method_library.get(method_suggested, {})
            check_in_days = method_data.get('check_in_days', 7)
            current_user.method_check_due = datetime.now() + timedelta(days=check_in_days)
        
        db.session.commit()
        
        # Step 9: Add to Memory System
        logger.debug("Step 9: Adding to Memory System...")
        
        conversation_memory.add_conversation_turn(
            user_id=user_id_str,
            user_message=user_message,
            bot_response=response_data['response'],
            nlu_data=nlu_understanding,
            response_data=response_data
        )
        conversation_memory.save_memory()
        
        # Step 10: Prepare Comprehensive Enhanced Response
        with app.app_context():
            current_user = User.query.filter_by(student_id=user_id_str, is_active=True).first()
            
            enhanced_response = {
                **response_data,
                'analysis': {
                    'intent': nlu_understanding['primary_intent'],
                    'confidence': nlu_understanding['confidence'],
                    'severity': nlu_understanding['severity_score'],
                    'emotional_state': nlu_understanding.get('emotional_state', {}).get('primary_emotion', 'neutral'),
                    'emotional_intensity': nlu_understanding.get('emotional_state', {}).get('intensity', 0.0),
                    'urgency': nlu_understanding['urgency_level'],
                    'crisis_detected': crisis_analysis['is_crisis'],
                    'crisis_level': crisis_analysis['risk_level'],
                    'crisis_score': crisis_analysis['crisis_score'],
                    'in_scope': nlu_understanding.get('in_scope', True),
                    'llama_analysis_used': nlu_understanding.get('ollama_analysis_used', False)
                },
                'user_progress': {
                    'total_conversations': current_user.total_conversations
                },
                'system_info': {
                    'response_time_ms': int((time.time() - start_time) * 1000),
                    'ollama_available': ollama_llama3.is_available,
                }
            }
            
            serializable_response = convert_numpy_types(enhanced_response)
            return jsonify(serializable_response)
    
    except Exception as e:
        logger.error(f"❌ Error in predict for user {data.get('userId', 'unknown')}: {str(e)}")
        logger.error(traceback.format_exc())
        update_system_state('predict', success=False)
        
        error_response = {
            "response": "I apologize, but I'm having some technical difficulties right now. Please try again in a moment, or contact emergency services at 911 if this is urgent.",
            "error": True,
            "error_type": "processing_error",
            "fallback_resources": {
                "crisis_hotline": "988",
                "emergency": "911",
                "crisis_text": "Text HOME to 741741"
            }
        }
        
        serializable_error = convert_numpy_types(error_response)
        return jsonify(serializable_error), 500
