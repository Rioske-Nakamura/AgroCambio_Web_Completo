# Instalar o AgroCâmbio Web em uma VM Linux

Este roteiro prepara a etapa de Laboratório de Sistemas Operacionais: iniciar o site como serviço, abrir pelo IP da VM e registrar os cinco conceitos de SO exigidos no projeto. A aplicação usa HTML, CSS e JavaScript; o Python entrega os arquivos na porta 8080 para a demonstração acadêmica em rede local, e os cálculos acontecem no navegador.

## 1 Escolher e baixar o Linux

Use **Ubuntu Server 24.04 LTS, edição amd64 para computadores Intel/AMD de 64 bits**. A versão 24.04.x continua recebendo manutenção de segurança até maio de 2029. Na página oficial, procure a área de versões LTS anteriores se a primeira opção mostrada for 26.04. Se você já possui Ubuntu Desktop ou Debian com Python 3 e systemd, o site também pode ser instalado; os passos de instalação do sistema serão diferentes.

- Ubuntu Server: https://ubuntu.com/download/server
- VirtualBox para Windows: https://www.virtualbox.org/wiki/Downloads

Não é necessário instalar interface gráfica na VM: você acessará o site pelo navegador do Windows.

## 2 Criar a máquina virtual

No VirtualBox, crie uma VM com estas configurações para o projeto:

| Opção | Configuração |
| --- | --- |
| Nome | AgroCambio-Linux |
| Sistema | Linux / Ubuntu de 64 bits |
| Imagem ISO | Ubuntu Server 24.04.x amd64 |
| Processadores | 2 vCPUs, respeitando os recursos do computador |
| Memória | 3072 MB; 2048 MB se o computador tiver poucos recursos |
| Disco | VDI de 25 GB, alocado dinamicamente |
| Instalação | Manual; use a opção para pular a instalação desassistida, quando exibida |

Os 3 GB são uma escolha confortável para este roteiro; a documentação do Ubuntu indica 1,5 GB como mínimo para instalar a ISO e sugere 3 GB ou mais. O disco de 25 GB acomoda o sistema e o projeto.

Se reaparecer o erro `AMD-V is disabled` ou `VERR_SVM_DISABLED`, ative **SVM Mode / AMD-V** na BIOS/UEFI do computador. Em Intel, a opção costuma ser **Intel Virtualization Technology / VT-x**. Isso exige reiniciar o computador; o nome e o caminho dependem da placa-mãe. Depois confira no Gerenciador de Tarefas do Windows, em Desempenho > CPU, se a virtualização aparece habilitada. A opção de virtualização aninhada dentro da VM não substitui essa configuração do computador.

## 3 Configurar a rede antes de instalar

O caminho principal usa **duas placas**. Desligue a VM para alterar as configurações.

1. No VirtualBox, abra Ferramentas > Rede ou Arquivo > Ferramentas > Gerenciador de Rede. Crie uma rede **Host-only / Somente hospedeiro** e mantenha o servidor DHCP habilitado. O nome dos menus pode variar com o idioma e a versão.
2. Em Configurações da VM > Rede > Adaptador 1, mantenha **NAT**, com o cabo conectado. Essa placa permite baixar pacotes no Ubuntu.
3. Em Adaptador 2, habilite a placa, escolha **Host-only / Somente hospedeiro** e selecione a rede criada. Mantenha o cabo conectado.
4. Deixe as duas interfaces obterem IPv4 por DHCP na instalação do Ubuntu.

Essa configuração permite acessar diretamente o IP da VM a partir do Windows. Não exige encaminhamento de portas. Host-only comunica o computador e as VMs desse computador; não permite, sozinho, o acesso de outro computador físico da rede.

## 4 Instalar o Ubuntu Server

1. Inicie a VM pela ISO. Escolha a instalação do Ubuntu Server.
2. Selecione idioma e teclado. Para teclado brasileiro, escolha a disposição adequada ao seu teclado, normalmente Português do Brasil / ABNT2.
3. Nas opções de rede, confirme que a placa NAT recebeu endereço por DHCP. A placa host-only também deve receber um endereço quando o DHCP da rede virtual estiver habilitado.
4. Mantenha proxy em branco e o espelho padrão, se sua rede não exige configuração específica.
5. No armazenamento, selecione o disco virtual de 25 GB criado para esta VM. A opção de usar o disco inteiro se refere a esse disco virtual. Mantenha os padrões de particionamento para esta instalação.
6. Crie seu usuário e senha. Os exemplos abaixo usam `felipe`; substitua pelo nome escolhido. Você pode usar `agrocambio` como nome do servidor.
7. Marque **Install OpenSSH server**. Para entrar por senha neste laboratório, mantenha a autenticação por senha permitida. Não é necessário importar chaves do GitHub nem selecionar pacotes adicionais de servidor.
8. Aguarde a instalação, reinicie e remova/desmonte a ISO quando solicitado. Entre com seu usuário.

Ao digitar a senha no terminal, os caracteres não aparecem na tela; isso é normal.

## 5 Preparar os comandos e descobrir o IP

No terminal do **Ubuntu**, execute uma linha por vez:

```bash
sudo apt update
sudo apt install -y python3 unzip curl openssh-server
sudo systemctl enable --now ssh
hostname -I
ip -br address
```

Você poderá ver dois endereços: um da NAT, como `10.0.2.15`, e outro da host-only, como `192.168.56.101`. Os valores são exemplos. Use o endereço real da interface host-only nas próximas etapas. O endereço NAT normalmente não é acessível diretamente pelo Windows.

Se a interface host-only estiver sem IPv4, primeiro confira a placa 2, o cabo e o DHCP no VirtualBox. Como as placas foram configuradas antes da instalação, o Ubuntu deve poder configurá-las pelo instalador. O apêndice de rede mostra um ajuste manual para instalações em que a segunda placa foi adicionada depois.

## 6 Transferir e instalar o projeto

No **PowerShell do Windows**, abra a pasta em que está o ZIP. Neste exemplo, o IP da VM é `192.168.56.101`:

```powershell
scp ".\AgroCambio_Web_Completo.zip" felipe@192.168.56.101:~/
ssh felipe@192.168.56.101
```

Na primeira conexão, confirme a chave somente depois de conferir que o IP pertence à sua VM. Digite a senha do usuário do Ubuntu. Se `ssh` ou `scp` não forem reconhecidos, instale **Cliente OpenSSH** nos Recursos Opcionais do Windows; não é preciso instalar um servidor SSH no Windows para enviar os arquivos.

De volta ao terminal do **Ubuntu**, extraia o pacote e execute o instalador:

```bash
cd ~
unzip AgroCambio_Web_Completo.zip
cd AgroCambio_Web_Completo
sudo bash producao/instalar_vm.sh
```

O instalador deve colocar os arquivos do site em `/var/www/agrocambio` e preparar `agrocambio.service`. O processo usa a conta `www-data` e a porta TCP 8080. Para atualizar o site depois de editar seus arquivos, execute novamente o instalador dentro da pasta atualizada do projeto.

## 7 Conferir o site funcionando

No **Ubuntu**:

```bash
systemctl status agrocambio.service --no-pager
curl -I http://127.0.0.1:8080
hostname -I
```

O serviço deve aparecer ativo, e a resposta HTTP da página deve indicar sucesso. No navegador do **Windows**, abra o endereço real da VM, por exemplo:

```text
http://192.168.56.101:8080
```

Use `http://` nesse endereço local. A porta 8080 faz parte da URL. Navegue pelas quatro seções, atualize as cotações e faça uma conversão. O navegador precisa de internet para consultar a API de câmbio; o Linux apenas entrega os arquivos do site.

Para verificar a inicialização automática, reinicie a VM e abra o site novamente:

```bash
sudo reboot
```

## 8 Registrar as evidências da disciplina

Faça capturas reais da VM e do site no seu computador. O pacote preparado não comprova uma VM já instalada.

| Conceito | Comando na VM | O que mostrar na captura |
| --- | --- | --- |
| Processo e serviço | `systemctl status agrocambio.service --no-pager` | Serviço ativo e processo Python |
| Processos | `ps -eo pid,user,%cpu,%mem,args` | PID, usuário e execução do servidor |
| Memória | `free -h` | Memória usada e disponível |
| Arquivos e diretórios | `ls -lah /var/www/agrocambio` | HTML, CSS, JavaScript e diretórios do site |
| Permissões | `stat -c '%A %a %U:%G %n' /var/www/agrocambio /var/www/agrocambio/index.html` | Modos e propriedade dos arquivos |
| Porta de rede | `sudo ss -ltnp 'sport = :8080'` | Processo ouvindo em TCP 8080 |

Execute também, na pasta do projeto:

```bash
sudo bash producao/coletar_evidencias.sh
```

Guarde o texto gerado e os prints em `producao/evidencias`. Inclua uma captura do navegador com **o IP real da VM e a porta 8080 visíveis na barra de endereço**, além do painel carregado. Para demonstrar os requisitos do site, registre uma conversão válida, uma entrada inválida e a versão estreita da interface. Essas imagens devem representar seus testes reais.

## 9 Resolver problemas comuns

| Situação | Verificação |
| --- | --- |
| VM não inicia por AMD-V/SVM ou VT-x | Confira a virtualização na BIOS/UEFI e reinicie o computador após habilitá-la. |
| Ubuntu inicia novamente no instalador | Desmonte a ISO da unidade óptica virtual e inicie pelo disco virtual. |
| Windows não alcança o IP da VM | Confira a placa 2 em host-only, DHCP habilitado, cabo conectado e o IP real mostrado por `ip -br address`. |
| Serviço não inicia | Execute `journalctl -u agrocambio.service -n 40 --no-pager` e confira o erro. |
| Porta 8080 já está ocupada | Use `sudo ss -ltnp 'sport = :8080'` para identificar o processo. O serviço do projeto deve ser o único servidor do projeto nessa porta. |
| Site abre, mas cotações falham | Confira a internet no navegador do Windows e tente Atualizar cotações. Dados salvos só aparecem quando há uma resposta válida anterior dentro do prazo. |
| Layout antigo depois de atualizar arquivos | Recarregue com Ctrl+F5 no navegador. |
| Teclado digita símbolos errados | Revise a disposição de teclado configurada no Ubuntu. |

Confira o firewall da VM com `sudo ufw status`. Se estiver inativo, não é preciso habilitá-lo para concluir este laboratório. Se já estiver ativo e bloquear o acesso, permita apenas o computador que fará a demonstração. Para um hospedeiro host-only com IP `192.168.56.1`, os exemplos são:

```bash
sudo ufw allow from 192.168.56.1 to any port 8080 proto tcp
sudo ufw allow from 192.168.56.1 to any port 22 proto tcp
```

Substitua o IP do hospedeiro se a sua rede virtual usar outro endereço. O instalador do site não precisa mudar as regras do firewall automaticamente.

## 10 Acessar a partir de outro computador físico

Para a demonstração adicional em outro computador da rede, use **Adaptador em modo Bridge** e selecione a placa física que está conectada à rede. Inicie a VM, obtenha seu novo IP e abra `http://IP-DA-VM:8080` no outro computador. Os dois computadores devem estar em uma rede que permita comunicação entre clientes; algumas redes Wi-Fi de visitantes ou institucionais bloqueiam isso.

O host-only atende à comunicação do Windows hospedeiro com sua VM. O teste em outro computador físico precisa ser registrado separadamente para comprovar essa condição.

## Apêndice A Encaminhamento NAT opcional

Se você quiser uma conexão alternativa local enquanto ajusta a placa host-only, configure estas regras em Configurações da VM > Rede > Adaptador 1 NAT > Avançado > Encaminhamento de portas:

| Nome | Protocolo | IP do hospedeiro | Porta do hospedeiro | IP do convidado | Porta do convidado |
| --- | --- | --- | --- | --- | --- |
| AgroCambio | TCP | 127.0.0.1 | 8080 | Em branco com DHCP padrão | 8080 |
| SSH | TCP | 127.0.0.1 | 2222 | Em branco com DHCP padrão | 22 |

Então, no Windows:

```powershell
scp -P 2222 ".\AgroCambio_Web_Completo.zip" felipe@127.0.0.1:~/
ssh -p 2222 felipe@127.0.0.1
```

O site pode ser aberto por `http://127.0.0.1:8080` no Windows. O `-P` do `scp` é maiúsculo; o `-p` do `ssh` é minúsculo. A porta 8080 do Windows precisa estar livre para usar essa regra. Quando o convidado usa IP estático, preencha também o IP do convidado na regra.

Esse teste confirma o encaminhamento, mas a captura final solicitada no enunciado deve mostrar o acesso **pelo IP real da VM**, usando host-only ou bridge.

## Apêndice B Segunda placa sem IPv4 no Ubuntu

Use esse ajuste apenas se o DHCP da placa host-only estiver habilitado no VirtualBox e a interface correspondente continuar sem endereço no Ubuntu. No console da VM, use `ip -br link` para descobrir o nome da segunda interface. O exemplo abaixo usa `enp0s8`; troque pelo nome real, se for diferente.

Abra um novo arquivo específico para essa interface:

```bash
sudo nano /etc/netplan/90-agrocambio-hostonly.yaml
```

Conteúdo, respeitando os espaços:

```yaml
network:
  version: 2
  ethernets:
    enp0s8:
      dhcp4: true
      optional: true
      dhcp4-overrides:
        use-routes: false
```

Salve e valide pelo console da VM:

```bash
sudo chmod 600 /etc/netplan/90-agrocambio-hostonly.yaml
sudo netplan generate
sudo netplan try
ip -br address
```

Aceite a configuração no prazo mostrado se a conectividade estiver correta. Essa interface serve para comunicar o hospedeiro com a VM; a saída para internet permanece pela placa NAT.

## Referências oficiais

- Ubuntu Server, downloads: https://ubuntu.com/download/server
- Ubuntu 24.04 LTS, manutenção: https://documentation.ubuntu.com/release-notes/24.04/
- Ubuntu Server, requisitos: https://ubuntu.com/server/docs/reference/installation/system-requirements/
- Ubuntu Server, instalação: https://ubuntu.com/server/docs/tutorial/basic-installation/
- Ubuntu, telas do instalador: https://canonical-subiquity.readthedocs-hosted.com/en/latest/tutorial/screen-by-screen.html
- Oracle VirtualBox, redes e encaminhamento: https://docs.oracle.com/en/virtualization/virtualbox/7.2/user/networkingdetails.html
- Oracle VirtualBox, virtualização do processador: https://docs.oracle.com/en/virtualization/virtualbox/7.1/user/TechnicalBackground.html
- Microsoft, Cliente OpenSSH: https://learn.microsoft.com/en-us/windows-server/administration/openssh/openssh_install_firstuse
- OpenSSH, comando scp: https://man.openbsd.org/scp
- Python, servidor HTTP: https://docs.python.org/3.12/library/http.server.html
- systemd, serviço: https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html
- Ubuntu, firewall: https://ubuntu.com/server/docs/how-to/security/firewalls/
- Canonical Netplan, configuração DHCP: https://netplan.readthedocs.io/en/latest/examples/

Consulta às referências em 29 de novembro de 2026. As escolhas de nome da VM, usuário de exemplo, duas vCPUs e organização dos diretórios foram adaptadas ao AgroCâmbio Web.
