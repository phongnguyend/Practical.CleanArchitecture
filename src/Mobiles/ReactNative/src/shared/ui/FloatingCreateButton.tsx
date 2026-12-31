import { useContext } from "react";
import { WorkspaceScroll } from "./WorkspaceScroll";
import { Button } from "./ui";

export function FloatingCreateButton({ title, onPress, disabled }: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { scrolling, footerHeight } = useContext(WorkspaceScroll);
  if (scrolling) {
    return null;
  }
  return (
    <Button
      title={title}
      variant="primary"
      onPress={onPress}
      disabled={disabled}
      style={{
        position: "absolute", right: 16, bottom: footerHeight + 16, minHeight: 56,
        borderRadius: 20, paddingHorizontal: 20, elevation: 6,
        shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
      }}
    />
  );
}
