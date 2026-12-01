import { useState, useEffect } from "react";

export default function Countdown() {

    const targetDate = new Date(
        "2027-01-09T00:00:00+05:30"
    ).getTime();

    const calculateTime = () => {

        const difference = targetDate - Date.now();

        if (difference <= 0) {
            return {
                days: 0,
                hours: 0,
                minutes: 0,
                seconds: 0
            };
        }

        return {
            days: Math.floor(difference / (1000 * 60 * 60 * 24)),

            hours: Math.floor(
                (difference / (1000 * 60 * 60)) % 24
            ),

            minutes: Math.floor(
                (difference / (1000 * 60)) % 60
            ),

            seconds: Math.floor(
                (difference / 1000) % 60
            )
        };
    };

    const [time, setTime] = useState(calculateTime);

    useEffect(() => {

        const timer = setInterval(() => {
            setTime(calculateTime());
        }, 1000);

        return () => clearInterval(timer);

    }, []);

    return (
        <div className="gv-countdown">

            <div className="gv-time-box">
                <strong>{String(time.days).padStart(2, "0")}</strong>
                <span>Days</span>
            </div>

            <div className="gv-time-box">
                <strong>{String(time.hours).padStart(2, "0")}</strong>
                <span>Hours</span>
            </div>

            <div className="gv-time-box">
                <strong>{String(time.minutes).padStart(2, "0")}</strong>
                <span>Minutes</span>
            </div>

            <div className="gv-time-box">
                <strong>{String(time.seconds).padStart(2, "0")}</strong>
                <span>Seconds</span>
            </div>

        </div>
    );
}