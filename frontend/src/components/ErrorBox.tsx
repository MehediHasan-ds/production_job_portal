export default function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null
  return <div className="message message-error">{message}</div>
}
