import process from "node:process";
import Stream from "node:stream";
import ollama from "ollama";

const stream = await ollama.chat({
    model:"deepseek-r1:7b",
    messages: [{ role: "user", content :"testing setup"}],
    Stream: true,
})

for await (const chunk of stream){
    process.stdout.write(chunk.message.content);
    
}