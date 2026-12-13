import { AIAssistantDrawer } from "./Components/AIAssistant/AIAssistantDrawer";
import { UserForm } from "./Form/Form";

function App() {
  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#f8f9fa",
        padding: "20px",
      }}
    >
      <UserForm />
      <AIAssistantDrawer />
    </div>
  );
}

export default App;
