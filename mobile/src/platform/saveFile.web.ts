export async function saveFile(
  name: string,
  text: string,
  type = "application/json",
): Promise<boolean> {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}
