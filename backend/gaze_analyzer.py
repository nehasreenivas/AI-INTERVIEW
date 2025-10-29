import cv2
import mediapipe as mp
import numpy as np

def calculate_gaze_score(video_path: str) -> float:
    mp_face_mesh = mp.solutions.face_mesh
    face_mesh = mp_face_mesh.FaceMesh(refine_landmarks=True)
    
    cap = cv2.VideoCapture(video_path)
    total_frames = 0
    gaze_frames = 0

    while True:
        success, frame = cap.read()
        if not success:
            break
        total_frames += 1

        # Convert to RGB
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = face_mesh.process(rgb_frame)
        if not results.multi_face_landmarks:
            continue

        # Take the first detected face
        face_landmarks = results.multi_face_landmarks[0]
        h, w, _ = frame.shape

        # Get left & right pupil coordinates
        left_eye = [face_landmarks.landmark[i] for i in [474, 475, 476, 477]]
        right_eye = [face_landmarks.landmark[i] for i in [469, 470, 471, 472]]

        # Calculate mean eye center positions
        left_center = np.mean([(p.x * w, p.y * h) for p in left_eye], axis=0)
        right_center = np.mean([(p.x * w, p.y * h) for p in right_eye], axis=0)

        # Approximate face center
        face_center_x = np.mean([lm.x for lm in face_landmarks.landmark]) * w

        # If eyes are roughly centered → looking forward
        if abs(left_center[0] - face_center_x) < w * 0.05 and abs(right_center[0] - face_center_x) < w * 0.05:
            gaze_frames += 1

    cap.release()
    face_mesh.close()

    if total_frames == 0:
        return 0.0

    gaze_score = (gaze_frames / total_frames) * 100
    return round(gaze_score, 2)