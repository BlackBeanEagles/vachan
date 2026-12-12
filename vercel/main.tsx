import { createRoot } from "react-dom/client";
import Editorial from "../app/editorial";
import "../app/globals.css";
import "../app/editorial.css";

const workspacePath = "https://vachan-everyday-action.meshedfig4.chatgpt.site/workspace";

createRoot(document.getElementById("root")!).render(<Editorial workspacePath={workspacePath} />);
