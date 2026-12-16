import { MessagePage } from "@/components/ui/message-page";

export default function NotFound() {
  return (
    <MessagePage
      title="Page not found"
      text="This page does not exist, or it may have been moved or deleted."
      homeHref="/teacher"
      homeLabel="Go to the dashboard"
    />
  );
}
