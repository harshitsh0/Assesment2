import { CollaborativeEditor } from "@/components/collaborative-editor";
import { demoDocumentId } from "@/server/seed";

export default function Home() {
  return <CollaborativeEditor documentId={demoDocumentId} />;
}
