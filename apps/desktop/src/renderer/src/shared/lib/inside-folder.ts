const BACKSLASH = String.fromCharCode(92);

export const insideFolder = (text: string, folder: string) => {
  if (!folder) return text;
  const forward = folder.split(BACKSLASH).join('/');
  return [folder + BACKSLASH, folder + '/', forward + '/'].reduce(
    (value, prefix) => value.split(prefix).join(''),
    text,
  );
};
