import { useState } from "react";
import { Home, Users, CalendarDays, MessageCircle } from "lucide-react";
import Participantes from "./features/participantes/components/Participantes";
import Programacao from "./features/programacao/components/Programacao";
import Mensagens from "./features/programacao/components/Mensagens";
import "./App.css";

type Tela = "inicio" | "participantes" | "programacao" | "mensagens";

function App() {
  const [tela, setTela] = useState<Tela>("inicio");

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon">C</div>
          <div>
            <strong>Confirmações</strong>
            <span>Gestão de designações</span>
          </div>
        </div>
      </header>

      <main className="app-content">
        {tela === "inicio" && (
          <section className="welcome-screen">
            <span className="page-label">PAINEL PRINCIPAL</span>
            <h1>Bem-vindo!</h1>
            <p>Organize as participações e confirmações da semana.</p>

            <div className="dashboard-card">
              <span>PRÓXIMA ETAPA</span>
              <h2>Organizar a programação</h2>
              <p>Cadastre a reunião e suas designações.</p>
              <button onClick={() => setTela("programacao")}>
                Acessar programação
              </button>
            </div>
          </section>
        )}

        {tela === "participantes" && <Participantes />}
        {tela === "programacao" && <Programacao />}
        {tela === "mensagens" && <Mensagens />}
      </main>

      <nav className="bottom-navigation">
        <button
          className={tela === "inicio" ? "active" : ""}
          onClick={() => setTela("inicio")}
        >
          <Home size={21} />
          <span>Início</span>
        </button>

        <button
          className={tela === "participantes" ? "active" : ""}
          onClick={() => setTela("participantes")}
        >
          <Users size={21} />
          <span>Participantes</span>
        </button>

        <button
          className={tela === "programacao" ? "active" : ""}
          onClick={() => setTela("programacao")}
        >
          <CalendarDays size={21} />
          <span>Programação</span>
        </button>

        <button
          className={tela === "mensagens" ? "active" : ""}
          onClick={() => setTela("mensagens")}
        >
          <MessageCircle size={21} />
          <span>Mensagens</span>
        </button>
      </nav>
    </div>
  );
}

export default App;
