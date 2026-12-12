import { authMode } from "#vachan-platform";
import Workspace from "../workspace-client";

export default function WorkspacePage() {
  return <Workspace nativeAuth={(authMode as string) === "native"} />;
}
