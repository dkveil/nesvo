export const folderName = (folder: string) =>
  folder.split(/[\\/]/).filter(Boolean).at(-1) ?? folder;
