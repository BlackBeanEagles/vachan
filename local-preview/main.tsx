import {StrictMode,Suspense} from "react";
import {createRoot} from "react-dom/client";
import App from "../app/page";
import Review from "../app/review/[token]/page";
import "../app/globals.css";
const token=location.pathname.startsWith("/review/")?location.pathname.split("/")[2]:null;
const params=Promise.resolve({token:token??""});
createRoot(document.getElementById("root")!).render(<StrictMode><Suspense fallback={<div>Opening your record…</div>}>{token?<Review params={params}/>:<App/>}</Suspense></StrictMode>);
