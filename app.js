// Configuration object with pre-configured API key
let _config = {
    openAI_api: "https://alcuino-chatbot.azurewebsites.net/api/OpenAIProxy",
    openAI_model: "gpt-4o-mini",
    ai_instruction: "You are a helpful and knowledgeable AI assistant. Provide comprehensive information on any topic. For songs, you can discuss themes, meanings, artist information, and song analysis. For math problems, provide step-by-step solutions. Be friendly, informative, and detailed in your responses.",
    response_id: ""
};


// Global variables for conversation management
let conversationHistory = [];

// DOM elements
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const typingIndicator = document.getElementById('typingIndicator');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    loadConversationHistory(); // Load saved history on startup
    initializeChat();
    attachEventListeners();
    messageInput.focus();
});

// Initialize chat with welcome message
function initializeChat() {
    if (conversationHistory.length === 0) {
        addMessage('assistant', 'Hello! I\'m your Personally AI assistant. Ask me anything!');
    } else {
        // Restore previous messages from history
        conversationHistory.forEach(msg => {
            displayMessage(msg.role, msg.content);
        });
    }
}

// Attach event listeners
function attachEventListeners() {
    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
}

// Send message function
async function sendMessage() {
    const message = messageInput.value.trim();
    if (!message) return;

    // Add user message to display and history
    addMessage('user', message);
    messageInput.value = '';
    showTypingIndicator();

    try {
        const response = await sendOpenAIRequest(message);
        hideTypingIndicator();
        
        // Add assistant response to display and history
        addMessage('assistant', response);
    } catch (error) {
        console.error('Error calling OpenAI API:', error);
        hideTypingIndicator();
        displayMessage('system', formatError(error), true);
    }
}

// Send OpenAI Request with conversation context
async function sendOpenAIRequest(text) {
    let requestBody = {
        model: _config.openAI_model,
        input: text,
        instructions: _config.ai_instruction,
    };

    // Only add previous_response_id if it exists
    if (_config.response_id.length > 0) {
        requestBody.previous_response_id = _config.response_id;
    }

    try {
        const response = await fetch(_config.openAI_api, {
            method: "POST",
            body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        const data = await response.json();
        console.log(data);
        
        let output = data.output[0].content[0].text;
        _config.response_id = data.id;

        return output;
    } catch (error) {
        console.error("Error calling OpenAI API:", error);
        throw error;
    }
}

// Add message to chat and history
function addMessage(role, content, isSystem = false) {
    if (!isSystem) {
        // Add to conversation history for local storage
        conversationHistory.push({
            role: role,
            content: content
        });
        
        // Save to localStorage after each message
        saveConversationHistory();
    }
    
    displayMessage(role, content, isSystem);
}

// Display message in chat UI
function displayMessage(role, content, isSystem = false) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    if (isSystem) {
        messageDiv.innerHTML = `<div class="message-content">${content}</div>`;
    } else {
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        messageDiv.innerHTML = `
            <div class="message-content">${formatContent(content)}</div>
            <div class="message-time">${timestamp}</div>
        `;
    }
    
    messageDiv.style.opacity = '0';
    chatMessages.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.style.opacity = '1';
        messageDiv.classList.add('fade-in');
    }, 10);
    
    scrollToBottom();
}

// Format content to remove markdown syntax and preserve formatting
function formatContent(content) {
    // Remove markdown headings (###, ##, #) - just the hashtags, keep the text
    content = content.replace(/^######\s+(.+)$/gm, '$1');
    content = content.replace(/^#####\s+(.+)$/gm, '$1');
    content = content.replace(/^####\s+(.+)$/gm, '$1');
    content = content.replace(/^###\s+(.+)$/gm, '$1');
    content = content.replace(/^##\s+(.+)$/gm, '$1');
    content = content.replace(/^#\s+(.+)$/gm, '$1');
    
    // Convert line breaks to <br> tags and preserve formatting
    return content
        .replace(/\n/g, '<br>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')  // Bold **text**
        .replace(/\*(.*?)\*/g, '<em>$1</em>')  // Italic *text*
        .replace(/`(.*?)`/g, '<code>$1</code>');  // Inline code `text`
}
// Save conversation history to localStorage
function saveConversationHistory() {
    try {
        localStorage.setItem('chatHistory', JSON.stringify(conversationHistory));
        localStorage.setItem('responseId', _config.response_id);
    } catch (error) {
        console.error('Error saving conversation history:', error);
    }
}

// Load conversation history from localStorage
function loadConversationHistory() {
    try {
        const savedHistory = localStorage.getItem('chatHistory');
        const savedResponseId = localStorage.getItem('responseId');
        
        if (savedHistory) {
            conversationHistory = JSON.parse(savedHistory);
        }
        
        if (savedResponseId) {
            _config.response_id = savedResponseId;
        }
    } catch (error) {
        console.error('Error loading conversation history:', error);
        conversationHistory = [];
    }
}

// Clear conversation history (add a button to call this)
function clearConversationHistory() {
    conversationHistory = [];
    _config.response_id = "";
    localStorage.removeItem('chatHistory');
    localStorage.removeItem('responseId');
    chatMessages.innerHTML = '';
    initializeChat();
}

// Show typing indicator
function showTypingIndicator() {
    typingIndicator.classList.remove('hidden');
    scrollToBottom();
}

// Hide typing indicator
function hideTypingIndicator() {
    typingIndicator.classList.add('hidden');
}

// Scroll chat to bottom
function scrollToBottom() {
    setTimeout(() => {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }, 100);
}

// Utility function to format error messages
function formatError(error) {
    if (error.message.includes('401')) {
        return 'Invalid API key. Please check your OpenAI API key and try again.';
    } else if (error.message.includes('429')) {
        return 'Rate limit exceeded. Please wait a moment before trying again.';
    } else if (error.message.includes('500')) {
        return 'OpenAI service is temporarily unavailable. Please try again later.';
    } else {
        return 'Sorry, I encountered an error. Please try again.';
    }
}

// Enhanced error handling for API calls
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
    hideTypingIndicator();
    displayMessage('system', formatError(event.reason), true);
    event.preventDefault();
});

// Handle network errors
window.addEventListener('online', function() {
    displayMessage('system', 'Connection restored. You can continue chatting.', true);
});

window.addEventListener('offline', function() {
    displayMessage('system', 'Connection lost. Please check your internet connection.', true);
});
