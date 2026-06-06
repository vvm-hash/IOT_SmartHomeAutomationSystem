import cv2
import firebase_admin
from firebase_admin import credentials, db
import time

# 🔐 Initialize Firebase
cred = credentials.Certificate("serviceAccountKey.json")
firebase_admin.initialize_app(cred, {
    "databaseURL": "https://smart-home-app-90650-default-rtdb.asia-southeast1.firebasedatabase.app/"
})

ref = db.reference("camera/on")

cap = None
prev_state = None  # 🔥 track last state

print("Listening for camera state...")

try:
    while True:
        camera_on = ref.get()

        # 🔥 Only act when state changes
        if camera_on != prev_state:
            prev_state = camera_on

            if camera_on:
                print("Camera ON")
                if cap is None:
                    cap = cv2.VideoCapture(0)

            else:
                print("Camera OFF")
                if cap is not None:
                    cap.release()
                    cap = None
                    cv2.destroyAllWindows()

        # 🔥 Show frames only if camera is ON
        if camera_on and cap is not None:
            ret, frame = cap.read()
            if ret:
                cv2.imshow("Camera Feed", frame)

        # 🔥 Exit with ESC key
        if cv2.waitKey(1) & 0xFF == 27:
            print("Exiting...")
            break

        # 🔥 Reduce Firebase load
        time.sleep(0.5)

except KeyboardInterrupt:
    print("Stopped manually")

except Exception as e:
    print("Error:", e)

finally:
    # 🔥 Clean shutdown
    if cap is not None:
        cap.release()
    cv2.destroyAllWindows()
    print("Cleanup done")