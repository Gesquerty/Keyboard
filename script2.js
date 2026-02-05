document.addEventListener("DOMContentLoaded", async function(event) {

    const verbose = false;

    //Backgound Freqeuncy Mode parameters
    const freqStart = 261; 
    const freqTime = 0.1;
    const freqValue = 0.4;
    const freqOffset = 0.5;
    const freqDelay = 0.01;

    //ADSR parameters
    const attackTime = 0.05;
    const attackLevel = 0.8;
    const sustainLevel = 0.5;
    const decayTime = 0.3;
    const releaseTime = 0.3;

    // Dancing Bailar images
    const bailarImages = [
        'dancing-bailar/dancing-bailar-1 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-2 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-3 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-4 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-5 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-6 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-7 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-8 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-9 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-10 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-11 (dragged).jpeg',
        'dancing-bailar/dancing-bailar-12 (dragged).jpeg'
    ];

    // Preload images
    let gifTimeout; // To manage the GIF visibility timerx
    const preloadedImages = [];
    bailarImages.forEach(src => {
        const img = new Image();
        img.src = src;
        preloadedImages.push(img);
    });
    let currentImageIndex = 0;

    //Setup for keyboard synth
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const globalGain = audioCtx.createGain(); //Global gain control
    globalGain.gain.setValueAtTime(0.8, audioCtx.currentTime)

    //Setup for frequency mode oscillator
    const GainFreq = audioCtx.createGain();
    GainFreq.gain.setValueAtTime(0, audioCtx.currentTime);
    GainFreq.connect(globalGain);

    //Add compressor node for clipping and shit
    //Note that I orginally tried other methods but since they were all contolr rate, I had to go with an audio rate solution
    await audioCtx.audioWorklet.addModule("compressor.js");
    const compressor = new AudioWorkletNode(audioCtx, "compressor");
    globalGain.connect(compressor);
    compressor.connect(audioCtx.destination);

    const Oscfreq = audioCtx.createOscillator();
    Oscfreq.type = 'sine';
    Oscfreq.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
    Oscfreq.connect(GainFreq);
    Oscfreq.start();


    const activeVoices = new Map();
    let keyPressed = {}

    //Notes and keys
    const keyboardFrequencyMap = {
        '90': 261.625565300598634,  //Z - C
        '83': 277.182630976872096, //S - C#
        '88': 293.664767917407560,  //X - D
        '68': 311.126983722080910, //D - D#
        '67': 329.627556912869929,  //C - E
        '86': 349.228231433003884,  //V - F
        '71': 369.994422711634398, //G - F#
        '66': 391.995435981749294,  //B - G
        '72': 415.304697579945138, //H - G#
        '78': 440.000000000000000,  //N - A
        '74': 466.163761518089916, //J - A#
        '77': 493.883301256124111,  //M - B
        '81': 523.251130601197269,  //Q - C
        '50': 554.365261953744192, //2 - C#
        '87': 587.329535834815120,  //W - D
        '51': 622.253967444161821, //3 - D#
        '69': 659.255113825739859,  //E - E
        '82': 698.456462866007768,  //R - F
        '53': 739.988845423268797, //5 - F#
        '84': 783.990871963498588,  //T - G
        '54': 830.609395159890277, //6 - G#
        '89': 880.000000000000000,  //Y - A
        '55': 932.327523036179832, //7 - A#
        '85': 987.766602512248223,  //U - B
    }

    //Get waveform type from dropdown
    let selectedWaveform = 'sine'; //default
    const waveformSelect = document.getElementById('mySelect');
    waveformSelect.addEventListener('change', function() {
        selectedWaveform = waveformSelect.value;
        console.log("Selected waveform: " + selectedWaveform);
    });

    // Frequency mode switch variable
    let frequencyMode = false;
    const freqSwitch = document.getElementById('freq-mode-switch');
    if (freqSwitch) {
        freqSwitch.addEventListener('change', function() {
            frequencyMode = freqSwitch.checked;

            //Switch starting frequency on and off
            if (frequencyMode) {
                GainFreq.gain.setTargetAtTime(freqValue, audioCtx.currentTime, 0.01);
                console.log("Frequency mode ON");
            } else {
                GainFreq.gain.setTargetAtTime(0, audioCtx.currentTime, releaseTime);
                console.log("Frequency mode OFF");
            }
        });
    }

    function startNote(key) {
        if (verbose) console.log("Note key played:", key);

        //ADSR  
        activeVoices.get(key)[0].stop(audioCtx.currentTime + 100);
        activeVoices.get(key)[0].type = selectedWaveform; //change waveform on retrigger
        activeVoices.get(key)[1].gain.cancelScheduledValues(audioCtx.currentTime);
        let gain = activeVoices.get(key)[1].gain.value;
        if (verbose) console.log("Current gain before retrigger:", 1-gain/attackLevel, gain);

        //attack
        activeVoices.get(key)[1].gain.setTargetAtTime(attackLevel, audioCtx.currentTime, attackTime*Math.min(Math.max(1-gain/attackLevel, 0.01), 1)); 
        //decay
        activeVoices.get(key)[1].gain.setTargetAtTime(sustainLevel, audioCtx.currentTime + 3*attackTime, decayTime); 
    }
    
    function stopNote(key) {
        activeVoices.get(key)[1].gain.cancelScheduledValues(audioCtx.currentTime);
        activeVoices.get(key)[1].gain.setTargetAtTime(0, audioCtx.currentTime, releaseTime);
        activeVoices.get(key)[0].stop(audioCtx.currentTime + 5*releaseTime);
    }

    //Handle key events
    //------------------------------
    window.addEventListener('keydown', keyDown, false);
    window.addEventListener('keyup', keyUp, false);

    function keyDown(event) {
        const key = (event.detail || event.which).toString();

        if (keyboardFrequencyMap[key] && !keyPressed[key]) {
            keyPressed[key] = true;
            if(!activeVoices.has(key)) {
                const osc = audioCtx.createOscillator();
                const gainNode = audioCtx.createGain();
                const gainNodeComp = audioCtx.createGain();
                osc.type = selectedWaveform;
                osc.connect(gainNode).connect(gainNodeComp)
                gainNodeComp.connect(globalGain);
                osc.frequency.setValueAtTime(keyboardFrequencyMap[key], audioCtx.currentTime);
                osc.start();
                gainNode.gain.value = 0.001;
                gainNodeComp.gain.value = 1.0;

                if (verbose) console.log("Voices started", key, activeVoices.size, gainNode.gain.value);

                osc.onended = function() {
                    try { gainNode.disconnect(); } catch (e) {}
                    if (activeVoices.has(key)) {
                        activeVoices.delete(key);
                    }
                    if (verbose) console.log("Voice ended for key:", key, activeVoices.size);
                };

                activeVoices.set(key, [osc, gainNode, gainNodeComp]);
            }

            startNote(key);

            if (frequencyMode) {
                Oscfreq.frequency.setTargetAtTime(keyboardFrequencyMap[key]*freqOffset+Math.random()+15, audioCtx.currentTime, freqTime);
                //Oscfreq.frequency.linearRampToValueAtTime(keyboardFrequencyMap[key], audioCtx.currentTime + freqTime);
            }

            // Extend the dancing Bailar image on key press
            const gif = document.getElementById('dancing-gif');
            if (gif) {
                clearTimeout(gifTimeout); // Cancel any existing timeout
                gif.style.display = 'block';
                gif.src = preloadedImages[currentImageIndex].src;
                currentImageIndex = (currentImageIndex + 1) % preloadedImages.length;
                gifTimeout = setTimeout(() => {
                    gif.src = '';
                    gif.style.display = 'none';
                }, 5000); // Extend by 1 second from now
            }
        }
    }

    function keyUp(event) {
        const key = (event.detail || event.which).toString();
        if (keyboardFrequencyMap[key] && keyPressed[key] && activeVoices.has(key)) {
            keyPressed[key] = false;
            stopNote(key);
            
            if (frequencyMode) {
                Oscfreq.frequency.setTargetAtTime(freqStart*freqOffset+Math.random()+15, audioCtx.currentTime+freqDelay, freqTime);
                //Oscfreq.frequency.linearRampToValueAtTime(freqStart, audioCtx.currentTime + freqTime);
            }
        }
    }
    //------------------------------

    //Adding clipping visualization
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    const bufferLength = analyser.fftSize;
    const floatData = new Float32Array(bufferLength);

    // Setup oscilloscope canvas
    const oscCanvas = document.getElementById('oscilloscope');
    let oscCtx = null;
    if (oscCanvas) {
        oscCtx = oscCanvas.getContext('2d');
        // ensure high-DPI looks ok
        const ratio = window.devicePixelRatio || 1;
        const w = oscCanvas.width;
        const h = oscCanvas.height;
        oscCanvas.width = Math.floor(w * ratio);
        oscCanvas.height = Math.floor(h * ratio);
        oscCanvas.style.width = w + 'px';
        oscCanvas.style.height = h + 'px';
        oscCtx.scale(ratio, ratio);
    }

    // Insert analyser into the output chain so it sees the summed output
    try { compressor.disconnect(); } catch (e) {}
    compressor.connect(analyser);
    analyser.connect(audioCtx.destination);

    const instMeter = document.getElementById('inst-level');
    const instText = document.getElementById('inst-level-text');
    const avgMeter = document.getElementById('avg-level');
    const avgText = document.getElementById('avg-level-text');

    // Set meters to amplitude mode (0 to 1)
    instMeter.min = 0;
    instMeter.max = 1;
    avgMeter.min = 0;
    avgMeter.max = 1;

    // Exponential smoothing state for short average (amplitude)
    let avgState = 0;

    function updateMeters() {

        analyser.getFloatTimeDomainData(floatData);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
            const v = floatData[i];
            sum += v * v;
        }
        const rms = Math.sqrt(sum / bufferLength); // amplitude, 0 to 1

        // Clamp to [0,1]
        const clampedInst = Math.max(0, Math.min(1, rms));
        instMeter.value = clampedInst;
        instText.textContent = clampedInst.toFixed(2);

        // Short exponential average (smooth the amplitude values)
        const smoothing = 0.08;
        avgState = avgState * (1 - smoothing) + clampedInst * smoothing;
        const clampedAvg = Math.max(0, Math.min(1, avgState));
        avgMeter.value = clampedAvg;
        avgText.textContent = clampedAvg.toFixed(2);

        // Draw oscilloscope waveform (centered)
        if (oscCtx) {
            const canvasW = parseInt(oscCanvas.style.width, 10) || oscCanvas.width;
            const canvasH = parseInt(oscCanvas.style.height, 10) || oscCanvas.height;
            oscCtx.clearRect(0, 0, canvasW, canvasH);
            // background
            oscCtx.fillStyle = '#111';
            oscCtx.fillRect(0, 0, canvasW, canvasH);
            // waveform
            oscCtx.lineWidth = 2;
            oscCtx.strokeStyle = '#0f0';
            oscCtx.beginPath();
            const sliceW = canvasW / bufferLength;
            let x = 0;
            for (let i = 0; i < bufferLength; i++) {
                const v = floatData[i];
                const y = (1 - (v + 1) / 2) * canvasH; // map -1..1 to 0..h
                if (i === 0) oscCtx.moveTo(x, y);
                else oscCtx.lineTo(x, y);
                x += sliceW;
            }
            oscCtx.stroke();
            // draw center line
            oscCtx.strokeStyle = 'rgba(255,255,255,0.08)';
            oscCtx.beginPath();
            oscCtx.moveTo(0, canvasH / 2);
            oscCtx.lineTo(canvasW, canvasH / 2);
            oscCtx.stroke();
        }

        requestAnimationFrame(updateMeters);
    }

    requestAnimationFrame(updateMeters);

});