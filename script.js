import { GestureRecognizer, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3";

// --- 1. Cart & State Logic ---
let cart = [];
let cartTotal = 0;
let isAwake = false; // Tracks if we are on the welcome screen or the main menu

window.handleOrder = function(itemName, price) {
    cart.push({ name: itemName, price: price });
    cartTotal += price;
    
    // Update Sidebar
    const cartList = document.getElementById('cart-items');
    const li = document.createElement('li');
    li.innerText = `${itemName} - $${price.toFixed(2)}`;
    cartList.appendChild(li);
    document.getElementById('total-price').innerText = cartTotal.toFixed(2);
    document.getElementById('status-text').innerText = `${itemName} added.`;

    // Speak
    const speech = new SpeechSynthesisUtterance(`${itemName} added.`);
    window.speechSynthesis.speak(speech);
}

window.handleCheckout = function() {
    if(cart.length === 0) return;
    document.getElementById('status-text').innerText = "Processing payment...";
    
    // Smart Voice Checkout
    const speech = new SpeechSynthesisUtterance(`Your total is ${cartTotal.toFixed(2)} dollars. Please hold your card up to the camera to pay.`);
    window.speechSynthesis.speak(speech);
    
    // Simulate payment success after 4 seconds
    setTimeout(() => {
        document.getElementById('status-text').innerText = "Payment Successful! Enjoy your food.";
        const successSpeech = new SpeechSynthesisUtterance("Payment successful. Thank you!");
        window.speechSynthesis.speak(successSpeech);
        cart = []; // empty cart
        cartTotal = 0;
        document.getElementById('cart-items').innerHTML = "";
        document.getElementById('total-price').innerText = "0.00";
    }, 4000);
}

// --- 2. Voice Input (The "Ears") ---
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
        const lastResultIndex = event.results.length - 1;
        const command = event.results[lastResultIndex][0].transcript.toLowerCase();
        
        // High Contrast Accessibility Toggle
        if (command.includes('high contrast') || command.includes('contrast')) {
            document.body.classList.toggle('high-contrast');
            const speech = new SpeechSynthesisUtterance(`High contrast mode toggled.`);
            window.speechSynthesis.speak(speech);
        }
        else if (command.includes('burger')) document.getElementById('btn-burger').click();
        else if (command.includes('fries')) document.getElementById('btn-fries').click();
        else if (command.includes('checkout') || command.includes('check out')) window.handleCheckout();
    };
    recognition.start();
}

// --- 3. Gesture AI Setup (The "Brain") ---
let gestureRecognizer;
const video = document.getElementById('webcam-welcome');
let lastVideoTime = -1;
let lastGestureTime = 0; 

async function loadAI() {
    const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm");
    gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
            delegate: "GPU"
        },
        runningMode: "VIDEO"
    });
    document.getElementById('loading-text').innerText = "AI Ready! Hold your hand up to start.";
}

async function setupCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        video.srcObject = stream;
        video.addEventListener("loadeddata", predictWebcam);
    } catch (err) {
        document.getElementById('loading-text').innerText = "Error: Please allow camera permissions!";
    }
}

// --- 4. The Main AI Loop ---
async function predictWebcam() {
    if (video.currentTime !== lastVideoTime && gestureRecognizer) {
        lastVideoTime = video.currentTime;
        const results = gestureRecognizer.recognizeForVideo(video, Date.now());

        if (results.gestures.length > 0) {
            const gestureName = results.gestures[0][0].categoryName;
            
            // PROXIMITY WAKE-UP: If asleep, any hand wakes it up
            if (!isAwake && gestureName !== "None") {
                isAwake = true;
                document.getElementById('welcome-screen').classList.add('hidden');
                document.getElementById('kiosk-container').classList.remove('hidden');
                const speech = new SpeechSynthesisUtterance("Welcome. What would you like to order?");
                window.speechSynthesis.speak(speech);
                lastGestureTime = Date.now();
            }
            
            // MENU CONTROLS: Only work if the app is awake
            else if (isAwake && Date.now() - lastGestureTime > 2000) { 
                if (gestureName === "Thumb_Up") {
                    document.getElementById('btn-burger').click();
                    lastGestureTime = Date.now();
                } else if (gestureName === "Victory") {
                    document.getElementById('btn-fries').click();
                    lastGestureTime = Date.now();
                } else if (gestureName === "Closed_Fist") {
                    window.handleCheckout();
                    lastGestureTime = Date.now();
                }
            }
        }
    }
    window.requestAnimationFrame(predictWebcam);
}

// Start!
loadAI().then(setupCamera);