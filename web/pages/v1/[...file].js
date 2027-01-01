/* Uygulamanın okuduğu JSON dosyaları, v1/ klasöründeki haliyle birebir. */
import { raw } from "../../lib/data.js";

export const getStaticPaths = () => [...raw].map(([file, body]) => ({ params: { file }, props: { body } }));
export const GET = ({ props }) => new Response(props.body, { headers: { "Content-Type": "application/json" } });
