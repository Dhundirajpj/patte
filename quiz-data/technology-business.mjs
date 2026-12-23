export const technologyBusiness = [
{category:8,roles:['technology or computing concept','associated technical concept','application or mechanism'],theme:'technology',rows:`
Database|Primary key|Record lookup|A structured collection can retrieve or update information without searching it manually|011
Relational database|Foreign key|Referential integrity|Tables relate rows by values that point to another table|222
SQL|Query language|SELECT statement|A declarative language specifies what information to retrieve rather than how to retrieve it|112
Index|B tree|Range query|A separate data structure speeds searches at the cost of storage and update work|122
Transaction|Atomicity|Rollback|A group of operations succeeds as a unit or leaves the earlier state intact|122
Isolation level|Read committed|Concurrent transactions|Rules determine what changes one database operation can observe from another|222
Schema|Data definition|Table columns|A blueprint determines the permitted structure of stored records|111
Normalization|Functional dependency|Reduced redundancy|Organising relational tables can prevent duplicated information and inconsistent updates|222
Data warehouse|Star schema|Analytical queries|Information from many sources is organised for reporting rather than transaction entry|222
Data lake|Object storage|Raw data|Large collections of varied formats can be stored before a final reporting schema is imposed|222
Cache|Cache hit|Latency reduction|A fast temporary store avoids repeated retrieval or computation|111
Content delivery network|Edge server|Static assets|Many geographically distributed servers reduce the distance between users and content|222
Load balancer|Health check|Traffic distribution|Requests are routed among multiple available servers|122
Reverse proxy|Upstream server|TLS termination|An intermediary receives requests on behalf of backend services|222
Firewall|Packet filter|Network access control|Rules restrict what network traffic is permitted to enter or leave|111
Router|Routing table|IP packets|A device forwards network traffic toward its destination|111
Switch|MAC address|Local network|A device forwards frames to the appropriate local network port|112
Modem|Modulation|Carrier signal|Digital information can travel over a medium using a changing physical signal|122
Wi-Fi|Wireless access point|Radio link|Local network connectivity uses radio instead of a physical cable|011
Bluetooth|Device pairing|Short range radio|Nearby electronic devices exchange data over a short-distance wireless link|011
Ethernet|Network frame|Wired LAN|A local network technology transmits data in frames|112
Domain Name System|DNS record|Name resolution|Human-readable internet names translate into addresses|122
IP address|Subnet mask|Network prefix|A numeric identifier locates a network endpoint|112
TCP|Acknowledgement|Reliable delivery|Network transport can retransmit lost segments and order data|222
UDP|Datagram|Connectionless transport|Network messages can be sent without establishing a reliable stream|222
HTTP|Status code|Request response|Web clients send messages and servers return responses|111
HTTPS|TLS|Encrypted transport|A web protocol protects requests from ordinary eavesdropping and tampering|122
WebSocket|Persistent connection|Bidirectional messaging|Client and server can exchange messages without creating a new request each time|222
Virtual private network|Tunnel|Encrypted route|A protected logical connection carries traffic over another network|222
Cloud computing|On demand resources|Elastic capacity|Computing infrastructure can be provisioned as a service instead of owned physically|111
Virtual machine|Hypervisor|Guest operating system|Software emulates a separate computer with isolated resources|222
Container|Namespace isolation|Portable image|An application runs with dependencies in an isolated environment sharing a host kernel|222
Kubernetes|Pod|Container orchestration|A system coordinates deployment and health of groups of services|222
Docker|Container image|Application packaging|Software and its dependencies are bundled as repeatable runnable units|122
Microservice|Service discovery|Independent deployment|A system is composed of smaller networked components with separate responsibilities|222
Monolith|Single deployment|Unified codebase|Application functions are packaged and deployed together instead of independently|122
API gateway|Rate limiting|Request routing|A common endpoint handles requests directed toward backend services|222
REST|Resource representation|Stateless request|A style of network software interaction emphasises resources and uniform operations|222
GraphQL|Graph query|Selected fields|A client asks for a precise shape of related data|222
JSON|Key value pair|Structured payload|A lightweight textual data format stores objects and arrays|111
XML|Markup tags|Nested elements|A textual representation uses named elements with start and end markers|111
HTML|Document structure|Web page|A markup language describes headings, links and other content|011
CSS|Style sheet|Visual presentation|Rules control layout, typography and visual styling of marked-up content|111
JavaScript|Event loop|Interactive web|A programming language commonly runs scripts in browsers|111
Python|Indentation|Readable scripting|A language uses indentation to mark blocks and is widely used for scripting|111
Java|Bytecode|Virtual machine runtime|Programs can compile to an intermediate representation executed by a runtime|111
Rust|Ownership|Memory safety|A systems language checks lifetimes and ownership without requiring a garbage collector|222
Go|Goroutine|Concurrency|A language offers lightweight concurrent execution and communication channels|222
Scratch|Block programming|Visual coding|Programming concepts are demonstrated by snapping together graphical blocks|111
Git|Commit hash|Version control|A distributed system records snapshots and histories of source files|111
Branch|Merge conflict|Parallel development|Separate lines of code changes can later be combined|111
Pull request|Code review|Proposed changes|A contributor requests that a separate development line be integrated|111
Build automation|Continuous integration|Regression testing|Repeated processes compile and test changes as they arrive|222
Unit test|Assertion|Isolated function|A focused check verifies a small piece of software independently|111
Integration test|Mock server|Component interaction|A test verifies that different parts cooperate rather than testing only a single routine|122
Regression test|Known behaviour|Bug prevention|A check ensures a previous working behaviour remains intact after changes|111
Debugger|Breakpoint|Stepping|A development tool lets execution pause and variables be inspected|111
Profiler|Flame graph|Performance measurement|A tool measures where a program spends resources|222
Memory leak|Garbage collector|Unreleased allocation|A program retains memory that is no longer useful|222
Stack|Last in first out|Push pop|A data structure retrieves the most recently added item first|111
Queue|First in first out|Enqueue|A data structure processes waiting items in insertion order|111
Heap|Priority queue|Priority insertion|A tree-shaped structure efficiently retrieves an extreme-priority item|222
Hash table|Collision|Key lookup|A data structure converts a key into a storage location|222
Binary search|Sorted array|Divide and conquer|A search repeatedly halves a sorted range|111
Recursion|Base case|Call stack|A function solves a smaller version of its own problem until a stopping condition|122
Sorting|Merge sort|Ordered arrangement|Records are rearranged according to a comparison key|111
Graph|Vertex|Connectivity|A mathematical structure represents objects and connections between them|112
Shortest path|Dijkstra algorithm|Weighted edges|A graph problem seeks a least-cost route between connected points|222
Machine learning|Training data|Pattern prediction|Systems learn from examples instead of being given every individual decision rule|111
Neural network|Backpropagation|Learned weights|Many layered units combine weighted inputs and adjust them from data|222
Classification|Class label|Decision boundary|A model assigns observations to discrete categories|111
Regression analysis|Continuous target|Numeric prediction|A statistical method estimates a quantity rather than a discrete class|122
Clustering|Centroid|Unsupervised learning|Objects are grouped by similarity without predefined labels|222
Overfitting|Validation set|Generalization|A model learns training examples too closely and performs worse on new cases|222
Cross validation|Fold|Model evaluation|Repeated held-out subsets help estimate performance on unseen examples|222
Embedding|Vector representation|Semantic similarity|Items are mapped into numerical coordinates so relationships can be measured|222
Transformer|Attention mechanism|Sequence modelling|A neural architecture learns relationships among sequence positions|222
Tokenization|Subword unit|Text preprocessing|Text is divided into pieces that a computational model can handle|222
Computer vision|Image recognition|Pixel data|A computing field extracts information from images and video|111
Natural language processing|Language model|Text understanding|A computing field analyses or produces human language|111
Optical character recognition|Scanned document|Text extraction|Software converts images of writing into machine-readable characters|122
Augmented reality|Digital overlay|Camera view|Generated information is superimposed on a view of the real environment|111
Virtual reality|Head mounted display|Immersive simulation|A digitally generated environment surrounds a user's senses|111
Blockchain|Distributed ledger|Consensus|Multiple participants maintain a shared sequence of linked records|222
Cryptographic hash|Digest|Integrity check|A one-way function converts data into a short fingerprint|222
Digital signature|Public key|Authenticity|A cryptographic method verifies that data was signed by the holder of a private key|222
Two factor authentication|One time code|Account protection|A login requires evidence from two different categories|111
Password manager|Encrypted vault|Credential storage|A tool stores and generates account credentials securely|111
Biometric authentication|Fingerprint sensor|Identity verification|A physical characteristic helps establish a user's identity|111
Encryption|Cipher key|Confidentiality|Readable information is transformed so authorised holders can recover it|111
Compression|Lossless encoding|File size reduction|Information is represented using fewer symbols or bits|111
JPEG|Lossy image compression|Photograph storage|A common image format trades some precision for smaller files|111
PNG|Alpha channel|Lossless raster image|A common image format supports transparent pixels without lossy compression|111
SVG|Vector graphics|Scalable illustration|Images are described through shapes rather than fixed pixels|111
PDF|Page layout|Portable document|A document format preserves intended appearance across systems|011
Spreadsheet|Cell reference|Formula|A grid of rows and columns can calculate values from other cells|011
Pivot table|Aggregation|Data summary|A tool groups and summarises tabular data interactively|111
QR code|Matrix barcode|Optical scanning|A square pattern stores data that a camera can read|011
NFC|Contactless payment|Near field link|Very short-range communication allows adjacent devices to exchange data|112
RFID|Radio tag|Inventory tracking|Objects can be identified through small tags read by radio|112
GPS|Satellite positioning|Triangulation|A receiver estimates position using signals from orbiting navigation satellites|011
Accelerometer|Motion sensor|Acceleration measurement|A sensor measures changes in velocity or apparent acceleration|111
Gyroscope|Angular velocity|Orientation sensing|A device measures rotation or helps determine orientation|122
Microcontroller|Embedded processor|Sensor control|A small computer on one chip runs dedicated device functions|222
Internet of Things|Connected sensor|Remote monitoring|Physical devices exchange observations over a network|111
3D printing|Additive manufacturing|Layer deposition|A physical object is built progressively from a digital model|111
Laser cutting|Focused beam|Precision fabrication|Focused light removes material along a controlled path|111
Solar panel|Photovoltaic cell|Direct current|Light energy is converted directly into electrical energy|111
Heat pump|Refrigerant cycle|Space heating|A machine moves heat instead of creating it solely through resistance|122
Fuel cell|Electrochemical reaction|Hydrogen fuel|A device produces electric current from a chemical reaction with a continuing fuel supply|222
Electric motor|Rotor|Magnetic torque|Electrical energy is converted into rotational mechanical motion|111
Generator|Alternator|Mechanical energy|Mechanical motion can produce electrical energy|111
Transformer coil|Turns ratio|Voltage conversion|A magnetic core couples coils to change alternating voltage|222
Rectifier|Diode bridge|AC to DC|A circuit converts alternating electrical current into one direction|222
Capacitor|Dielectric|Charge storage|Separated conducting surfaces store energy in an electric field|222
Resistor|Ohmic heating|Current limitation|A passive component impedes electrical current|111
Inductor|Magnetic field energy|Coil winding|A component stores energy in a magnetic field as current flows|222
Transistor|Logic gate|Electronic switching|A small semiconductor device controls current in circuits|111
Photodiode|Light sensor|Photoelectric current|A semiconductor device responds to incident light with electrical current|222
Thermistor|Temperature sensor|Variable resistance|A component changes resistance substantially when heated or cooled|222
`},
{category:17,roles:['business or economics concept','associated business concept','practical measure or mechanism'],theme:'business and economics',rows:`
Revenue|Sales turnover|Top line|The amount earned from selling goods or services before most expenses|011
Gross profit|Cost of goods sold|Gross margin|Sales proceeds minus the direct costs of goods sold|111
Operating profit|Operating expenses|Operating margin|Business earnings after routine operations but before certain financing and tax items|111
Net profit|Bottom line|Net margin|Remaining earnings after recognised expenses including taxes|111
Cash flow|Cash balance|Liquidity|Money enters and leaves a business at particular times, unlike accrued accounting income|111
Working capital|Current assets|Current liabilities|Short-term resources less short-term obligations|111
Balance sheet|Assets|Liabilities|A financial statement presents a position at a particular date|111
Income statement|Accrual accounting|Period earnings|A financial report describes performance over an accounting period|111
Depreciation|Useful life|Fixed asset|Cost of a tangible long-lived resource is spread over expected use|122
Amortization|Intangible asset|Expense allocation|Cost of certain intangible resources is allocated across periods|222
Inventory|Stock turnover|Warehousing|Goods are held for sale, production or use before customer delivery|111
Receivables|Credit sales|Collection period|Money owed to a company by customers who have not yet paid|122
Payables|Supplier invoice|Payment period|A company's obligations to suppliers awaiting payment|122
Break even point|Contribution margin|Fixed costs|The sales level where total revenue equals total cost|111
Marginal cost|Incremental output|Additional expense|Cost associated with producing one more unit|122
Opportunity cost|Foregone alternative|Trade off|The value lost when one option is chosen over the next best alternative|111
Sunk cost|Irrecoverable expense|Future decision|A past expense cannot be changed by a present choice|111
Economies of scale|Average cost|Large output|Increasing production can lower cost per unit|111
Diseconomies of scale|Coordination cost|Organisational complexity|An operation can grow so large that per-unit costs rise|222
Supply chain|Procurement|Logistics|A connected system brings resources through production to customers|111
Just in time|Lean inventory|Replenishment|Materials arrive near the moment they are needed rather than being stored in excess|122
Six Sigma|Defect reduction|Process variation|A structured improvement method targets errors and inconsistency|122
Kaizen|Continuous improvement|Small changes|A Japanese philosophy emphasises repeated incremental improvement|122
Kanban|Visual workflow|Work in progress|Cards or signals manage tasks and limit overload|122
Value chain|Primary activities|Competitive advantage|Business activities collectively turn inputs into customer value|122
Market share|Industry sales|Competitive position|A firm's sales as a fraction of a defined market|111
Market segmentation|Target market|Customer groups|Customers are divided into groups with meaningful shared needs|111
Positioning|Brand perception|Differentiation|A product is given a distinct place in customers' minds|111
Brand equity|Brand recognition|Price premium|A recognised brand can add value beyond functional features|111
Customer lifetime value|Retention|Future contribution|An estimate of a customer's economic value across the relationship|222
Customer acquisition cost|Marketing spend|New customers|Amount spent to secure an additional paying customer|222
Churn|Subscription cancellation|Customer attrition|A proportion of customers stop using a service over a period|111
Conversion rate|Purchase funnel|Completed action|Share of people taking a desired step after an opportunity to act|111
Freemium|Premium tier|Free basic service|Core access is free while additional benefits require payment|111
Subscription model|Recurring revenue|Periodic fee|Customers pay repeatedly for continued access rather than once per object|111
Licensing|Royalty|Intellectual property|One party permits another to use rights under agreed terms|111
Franchise|Franchisor|Business format|An independent operator pays to use an established business system and brand|111
Joint venture|Shared ownership|Project partnership|Two or more organisations combine resources for a defined business undertaking|122
Merger|Acquisition|Corporate combination|Businesses combine operations or one gains control over another|111
Due diligence|Data room|Risk assessment|A structured investigation tests assumptions before a proposed deal|222
Synergy|Integration|Combined value|Combined operations may achieve benefits unavailable separately|122
Vertical integration|Upstream supplier|Downstream distribution|An organisation gains control over different stages of its supply chain|222
Horizontal integration|Competitor consolidation|Same industry|An organisation combines with another at a similar stage of production|222
Porter's Five Forces|Supplier bargaining power|Industry structure|A framework assesses competition and pressures affecting industry attractiveness|222
SWOT analysis|Strengths and weaknesses|External opportunities|A framework contrasts internal capabilities with external conditions|111
PESTLE analysis|Macro environment|Regulatory factors|A framework scans political, economic, social and other external forces|222
Blue ocean strategy|Uncontested market space|Value innovation|A strategy seeks demand beyond existing patterns of competition|222
Ansoff matrix|Market penetration|Product development|A growth framework cross-classifies new and existing products and markets|222
BCG matrix|Relative market share|Market growth|A portfolio tool classifies units along growth and share dimensions|222
Product market fit|Customer demand|Value proposition|A product satisfies needs strongly enough to sustain meaningful adoption|111
Minimum viable product|Hypothesis testing|Early feedback|A minimal version tests important assumptions before extensive development|122
Agile development|Sprint|Iterative delivery|Teams deliver small increments and adapt plans based on feedback|111
Scrum master|Product backlog|Sprint review|A role helps a team use a structured iterative delivery framework|122
Roadmap|Milestone|Product planning|A high-level plan communicates intended direction and important outcomes|111
Key performance indicator|Business objective|Metric|A selected measure tracks progress toward an important result|111
OKR|Key result|Measurable outcome|A framework connects an ambition with measurable results|122
Balanced scorecard|Learning and growth|Performance perspectives|A management framework combines financial and nonfinancial views|222
Gross domestic product|Final goods|Economic output|A measure of the value of production within national borders over time|111
Gross national income|Primary income|Resident earnings|A measure includes production-related income accruing to residents|222
Inflation|Price index|Purchasing power|General price levels rise, reducing what a currency unit buys|111
Deflation|Falling prices|Price level decline|A broad and sustained reduction in general price levels|122
Stagflation|Economic stagnation|High inflation|Weak output growth coexists with elevated price pressures|222
Recession|Business cycle|Economic contraction|Broad economic activity declines over an extended period|111
Fiscal policy|Government spending|Taxation|Public budgets are used to influence economic activity and allocation|122
Monetary policy|Central bank|Policy rate|A monetary authority adjusts conditions affecting credit and money|122
Interest rate|Borrowing cost|Time value of money|A price is charged for the use of funds over time|111
Compound interest|Interest on interest|Exponential growth|Returns accumulate on both original funds and previously earned returns|111
Discount rate|Present value|Future cash flow|A rate translates future monetary amounts into today's equivalent|222
Net present value|Discounted benefits|Initial outlay|Expected discounted inflows minus discounted outflows measure value today|222
Internal rate of return|Zero NPV|Discounted cash flow|A rate makes the present value of project inflows and outflows equal|222
Payback period|Initial investment|Capital recovery|Time needed for cumulative cash inflows to recover a starting expenditure|122
Diversification|Portfolio risk|Asset mix|Combining exposures can reduce dependence on a single outcome|111
Correlation|Co-movement|Statistical association|A measure describes how variables tend to change together|111
Volatility|Standard deviation|Price variability|A measure captures how dispersed changes are around their average|122
Bond|Coupon|Maturity date|A debt instrument generally promises payments under set terms|111
Equity|Shareholder|Ownership stake|An ownership claim in a business differs from a creditor's contractual claim|111
Dividend|Distribution|Retained earnings|A company distributes value to shareholders under approved arrangements|111
Market capitalization|Outstanding shares|Share price|A public company's share price multiplied by shares outstanding gives a market value|122
Public offering|Prospectus|Listed shares|Securities are offered to public investors under the applicable disclosure process|122
Venture capital|Startup funding|Growth investment|Investors fund young businesses with potential for substantial expansion|111
Private equity|Buyout|Unlisted company|Investment funds acquire stakes outside ordinary public-market trading|122
Angel investor|Seed stage|Individual investor|An individual provides early capital and sometimes mentoring to young ventures|111
Bootstrapping|Self funding|Organic growth|A business develops primarily through founders' resources and operating cash|122
LTV CAC ratio|Unit economics|Acquisition efficiency|A ratio compares estimated lifetime contribution with the cost of acquiring a customer|222
Network effect|User adoption|Platform value|A product becomes more valuable to users as participation grows|122
Two sided market|Marketplace platform|Cross side effect|A platform links distinct groups that benefit from interacting|222
Asymmetric information|Adverse selection|Moral hazard|One party to an exchange knows materially more than another|222
Game theory|Nash equilibrium|Strategic choice|Participants' outcomes depend on the choices of other participants|222
Prisoner's dilemma|Dominant strategy|Mutual cooperation|Individual incentives can produce a worse joint result than cooperation|222
Price elasticity|Demand response|Percentage change|A measure estimates how strongly quantity demanded responds to price changes|222
Comparative advantage|Opportunity cost trade|Specialization|Trade can benefit parties that differ in relative rather than absolute costs|222
Monopoly|Single seller|Barriers to entry|One seller has substantial market control in a defined market|111
Oligopoly|Few firms|Strategic interdependence|A small number of firms substantially influence a market|122
Perfect competition|Price taker|Homogeneous product|Many buyers and sellers trade a standardised product in an idealised market|222
Externality|Social cost|Third party effect|An activity affects others who are not directly part of the transaction|222
Public good|Non rivalry|Non excludability|Consumption by one person does not necessarily reduce another's access, and exclusion is difficult|222
Giffen good|Income effect|Demand anomaly|An inferior good can exceptionally see demand rise with price under particular conditions|222
`}
];
