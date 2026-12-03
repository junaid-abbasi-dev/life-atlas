import { pipeline } from "@huggingface/transformers"

let embedder = null

function getEmbedder() {
    if (!embedder) {
        embedder = pipeline(
            "feature-extraction",
            "onnx-community/all-MiniLM-L6-v2-ONNX",
            { dtype: "q4" }
        )
    }
    return embedder
}
export default getEmbedder;