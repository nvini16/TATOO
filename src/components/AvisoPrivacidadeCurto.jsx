import { Link } from 'react-router-dom';

function AvisoPrivacidadeCurto({ texto = 'Seus dados são tratados conforme a LGPD.' }) {
  return (
    <p className="aviso-privacidade-curto">
      <span>{texto} </span>
      <Link to="/Privacidade">Política de Privacidade</Link>
    </p>
  );
}

export default AvisoPrivacidadeCurto;