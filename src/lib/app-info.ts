import packageJson from "../../package.json";

/** Versão exibida em Configurações ("BitEnglish v{versão}"). Use só no servidor. */
export const APP_VERSION: string = packageJson.version;
