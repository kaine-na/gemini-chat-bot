const chatForm = document.getElementById('chat-form');
const chatBox = document.getElementById('chat-box');
const userInput = document.getElementById('user-input');
const fileInput = document.getElementById('file-input');
const uploadBtn = document.getElementById('upload-btn');
const filePreview = document.getElementById('file-preview');
const previewImg = document.getElementById('preview-img');
const removeFileBtn = document.getElementById('remove-file');
const fileNameDisplay = document.getElementById('file-name');

// Sound Effects
const sfxSend = new Audio('https://cdn.freesound.org/previews/556/556734_12235257-lq.mp3');
const sfxReceive = new Audio('https://cdn.freesound.org/previews/536/536108_11776503-lq.mp3');
sfxSend.volume = 0.4;
sfxReceive.volume = 0.4;

let conversationHistory = [];
let selectedFile = null;

// Auto-resize textarea & Handle Enter to Send
userInput.addEventListener('input', function () {
  this.style.height = 'auto';
  this.style.height = (this.scrollHeight) + 'px';
  if (this.value === '') this.style.height = 'auto';
});

userInput.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (this.value.trim() !== '' || selectedFile) {
      chatForm.requestSubmit();
    }
  }
});

// File Upload Handling
uploadBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  selectedFile = file;
  fileNameDisplay.textContent = file.name;

  // Show preview
  filePreview.classList.remove('hidden');

  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = (e) => previewImg.src = e.target.result;
    reader.readAsDataURL(file);
  } else {
    // Generic icon for non-image files
    previewImg.src = 'https://cdn-icons-png.flaticon.com/512/124/124837.png'; // Generic Document Icon
  }
});

removeFileBtn.addEventListener('click', () => {
  selectedFile = null;
  fileInput.value = '';
  filePreview.classList.add('hidden');
});

// Initial Welcome
window.addEventListener('DOMContentLoaded', () => {
  showWelcomeState();
});

function showWelcomeState() {
  chatBox.innerHTML = '';
  addMessage("Hello! I'm Gemini. I can see images, read PDFs, and listen to audio. How can I help you?", 'model');

  const suggestions = ["Analyze this image", "Summarize this PDF", "What's in this audio?", "Write a story"];
  const chipsContainer = document.createElement('div');
  chipsContainer.className = 'flex flex-wrap gap-2 mt-4 px-4 animate__animated animate__fadeInUp';
  chipsContainer.id = 'suggestions';

  suggestions.forEach(text => {
    const chip = document.createElement('button');
    chip.className = 'btn btn-sm btn-outline btn-accent suggestion-chip rounded-full normal-case border-white/20 text-gray-300 hover:bg-white/10 hover:text-white hover:border-white/40';
    chip.textContent = text;
    chip.onclick = () => {
      userInput.value = text;
      userInput.focus();
      chipsContainer.remove();
    };
    chipsContainer.appendChild(chip);
  });

  chatBox.appendChild(chipsContainer);
}

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = userInput.value.trim();
  if (!text && !selectedFile) return;

  const suggestions = document.getElementById('suggestions');
  if (suggestions) suggestions.remove();

  // 1. Add user message
  addMessage(text, 'user', null, false, selectedFile);

  // Reset Input
  userInput.value = '';
  userInput.style.height = 'auto';
  const currentFile = selectedFile; // Keep reference for history

  // Clear file selection
  selectedFile = null;
  fileInput.value = '';
  filePreview.classList.add('hidden');

  playSound(sfxSend);

  // 2. Add to history (Text only for now, file is sent separately)
  conversationHistory.push({ role: 'user', text: text });

  // 3. Show "Thinking..."
  const loadingId = 'loading-' + Date.now();
  addMessage('Thinking...', 'model', loadingId, true);

  try {
    // Prepare FormData
    const formData = new FormData();
    formData.append('conversation', JSON.stringify(conversationHistory));
    if (currentFile) {
      formData.append('file', currentFile);
    }

    // 4. Send request
    const response = await fetch('/api/chat', {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Error ${response.status}: ${errorData.error || response.statusText}`);
    }

    const data = await response.json();
    const aiResponse = data.result;

    // 5. Update response
    updateMessage(loadingId, aiResponse);
    playSound(sfxReceive);

    // 6. Add AI response to history
    conversationHistory.push({ role: 'model', text: aiResponse });

  } catch (error) {
    console.error(error);
    updateMessage(loadingId, `⚠️ **Oops!**\n${error.message}`, true);
  }
});

function addMessage(text, role, id = null, isLoading = false, file = null) {
  const isUser = role === 'user';
  const chatDiv = document.createElement('div');
  chatDiv.className = `chat ${isUser ? 'chat-end' : 'chat-start'} message-pop group`;
  if (id) chatDiv.id = id;

  // Avatars
  const avatar = isUser
    ? 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix' // User Avatar
    : 'https://api.dicebear.com/7.x/bottts/svg?seed=Gemini&backgroundColor=transparent'; // Robot Avatar

  // Bubble Colors (Gradient for User, Dark Glass for Bot)
  const bubbleClass = isUser
    ? 'chat-bubble bg-gradient-to-br from-pink-600 to-purple-600 text-white shadow-lg'
    : 'chat-bubble bg-gray-800/80 backdrop-blur-md text-gray-100 shadow-lg border border-white/5';

  const headerText = isUser ? 'You' : 'Gemini';
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let fileHtml = '';
  if (file) {
    const isImage = file.type.startsWith('image/');
    fileHtml = `
            <div class="mb-2 rounded-lg overflow-hidden border border-white/10">
                ${isImage
        ? `<img src="${URL.createObjectURL(file)}" class="max-w-xs max-h-48 object-cover" alt="Uploaded Image">`
        : `<div class="p-3 bg-white/10 flex items-center gap-2"><span class="text-2xl">📄</span> <span class="text-sm truncate">${file.name}</span></div>`
      }
            </div>
        `;
  }

  chatDiv.innerHTML = `
        <div class="chat-image avatar placeholder">
            <div class="w-10 rounded-full ring ring-offset-2 ring-offset-gray-900 ${isUser ? 'ring-pink-500' : 'ring-purple-500'}">
                <img alt="${headerText}" src="${avatar}" />
            </div>
        </div>
        <div class="chat-header opacity-50 text-xs mb-1 text-gray-400">
            ${headerText} <time>${time}</time>
        </div>
        <div class="chat-bubble ${bubbleClass} ${isLoading ? 'animate-pulse' : ''} prose prose-invert prose-sm max-w-none break-words shadow-xl">
            ${fileHtml}
            ${isLoading ? text : marked.parse(text)}
        </div>
    `;

  chatBox.appendChild(chatDiv);
  scrollToBottom();
}

function updateMessage(id, newText, isError = false) {
  const messageDiv = document.getElementById(id);
  if (messageDiv) {
    const bubble = messageDiv.querySelector('.chat-bubble');
    if (isError) {
      bubble.textContent = newText;
      bubble.className = 'chat-bubble chat-bubble-error text-white shadow-lg';
    } else {
      bubble.innerHTML = marked.parse(newText);
    }
    bubble.classList.remove('animate-pulse');
  }
  scrollToBottom();
}

function scrollToBottom() {
  chatBox.scrollTop = chatBox.scrollHeight;
}

function playSound(audio) {
  try {
    audio.currentTime = 0;
    audio.play().catch(() => { });
  } catch (e) { }
}
