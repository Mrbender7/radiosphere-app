import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initTvMode } from "@/lib/tvMode";

const render = () => createRoot(document.getElementById("root")!).render(<App />);
// The device type (phone or television) is known before the first screen is drawn.
initTvMode().then(render, render);
