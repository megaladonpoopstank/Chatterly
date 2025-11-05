const socket = io();

const myVideo = document.getElementById('my-video');
const strangerVideo = document.getElementById('stranger-video');
const connectBtn = document.getElementById('connect-btn');
const micBar = document.getElementById('mic-bar');

let localStream;
let pc;
const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };

async function startLocalVideo() {
    localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    myVideo.srcObject = localStream;

    // Monitor mic
    const audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(localStream);
    const analyser = audioContext.createAnalyser();
    source.connect(analyser);
    analyser.fftSize = 256;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    function updateMicBar() {
        analyser.getByteFrequencyData(dataArray);
        let sum = dataArray.reduce((a,b)=>a+b,0);
        micBar.style.width = Math.min(sum / 1000 * 100, 100) + '%';
        requestAnimationFrame(updateMicBar);
    }
    updateMicBar();
}

connectBtn.onclick = () => {
    connectBtn.disabled = true;
    connectBtn.textContent = "Connecting...";
    socket.emit('find-stranger');
};

socket.on('match', async (otherId) => {
    pc = new RTCPeerConnection(config);
    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

    pc.ontrack = event => {
        strangerVideo.srcObject = event.streams[0];
    };

    pc.onicecandidate = event => {
        if(event.candidate) socket.emit('ice-candidate', { to: otherId, candidate: event.candidate });
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('offer', { to: otherId, sdp: offer });
});

socket.on('offer', async data => {
    pc = new RTCPeerConnection(config);
    localStream.getTracks().forEach(track => pc.addTrack(track, localStream));

    pc.ontrack = event => strangerVideo.srcObject = event.streams[0];
    pc.onicecandidate = event => {
        if(event.candidate) socket.emit('ice-candidate', { to: data.from, candidate: event.candidate });
    };

    await pc.setRemoteDescription(data.sdp);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('answer', { to: data.from, sdp: answer });
});

socket.on('answer', data => {
    pc.setRemoteDescription(data.sdp);
});

socket.on('ice-candidate', candidate => {
    pc.addIceCandidate(candidate);
});

startLocalVideo();
