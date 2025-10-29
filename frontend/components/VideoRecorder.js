import { useRef, useState } from "react";

export default function VideoRecorder({ onVideoReady }) {
  const videoRef = useRef();
  const mediaRecorderRef = useRef();
  const [recording, setRecording] = useState(false);
  const [videoChunks, setVideoChunks] = useState([]);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    videoRef.current.srcObject = stream;
    mediaRecorderRef.current = new MediaRecorder(stream);
    mediaRecorderRef.current.ondataavailable = (e) => setVideoChunks((prev) => [...prev, e.data]);
    mediaRecorderRef.current.onstop = () => {
      const blob = new Blob(videoChunks, { type: "video/webm" });
      onVideoReady(blob);
    };
    mediaRecorderRef.current.start();
    setRecording(true);
  };

  const stopRecording = () => {
    mediaRecorderRef.current.stop();
    setRecording(false);
    videoRef.current.srcObject.getTracks().forEach(track => track.stop());
  };

  return (
    <div>
      <video ref={videoRef} autoPlay muted style={{ width: "400px" }} />
      {!recording ? (
        <button onClick={startRecording}>Start Recording</button>
      ) : (
        <button onClick={stopRecording}>Stop Recording</button>
      )}
    </div>
  );
}