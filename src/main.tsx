import { hydrate } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Solved } from "./app/solve";
import { App } from "./ui/App";
import "./ui/style.css";

function Live({ first }: { first: Solved }) {
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);
  return <App first={first} live={live} />;
}

const root = document.getElementById("app");
const printed = document.getElementById("opening")?.textContent;
if (root && printed) hydrate(<Live first={JSON.parse(printed)} />, root);
