import { useSearchParams } from "react-router-dom";
import Menu from "./Menu";

export default function TakeawayMenu() {
  const [params] = useSearchParams();
  const token = params.get("token");

  if (!token) {
    return <p>Invalid or expired QR. Please rescan.</p>;
  }

  return <Menu takeawayToken={token} />;
}
