/**
 * All of the site's content: projects, experience, about page and links.
 * Edit text here; index.html builds every page from it. Image paths are relative to the site root.
 */
window.SITE = {
  name: "Alan Zhao",
  program: "Engineering Physics",
  school: "McMaster University",
  intro:
    "I design and build mechanical systems: CAD, FEA, prototyping and fabrication. Most recently a product engineering and vehicle safety intern at Toyota Canada.",
  now: "Powertrain integration on McMaster EcoCAR.",
  email: "zhaoa59@mcmaster.ca",
  linkedin: "https://www.linkedin.com/in/alanzhao0/",
  resume: "Alan_Zhao_Resume.pdf", // replace this file in the site root to update the resume
  headshot: "images/headshot/Headshot.png",
  updated: "Dec 2026",

  // Background artwork for the minimal landing page. Leave src empty for a plain background.
  art: { src: "", credit: "" },

  // About page: a short intro (one string per paragraph), in Alan's own casual voice.
  aboutIntro: [
    "hello. i'm alan, an engineering physics student at mcmaster. i like to design and build mechanical things. right now i'm looking for projects to make.",
    "outside of that i watch a lot of shows and films, go to live shows, read, dress up and play too much league."
  ],

  // About page lists. Each group's heading hangs to the left and its items are indented under it,
  // so they read as "favourite designer", "favourite show", ... [label, answer, optional link]
  qa: [
    {
      head: "favourite",
      items: [
        ["designer", "JULIUS, by Tatsuro Horikawa"],
        ["show", "Code Geass"],
        ["movie", "The Secret World of Arrietty"]
      ]
    },
    {
      head: "currently",
      items: [
        ["reading", "The Stranger, Albert Camus"],
        ["on repeat", "“Too Much Fun”, Starflyer 59"]
      ]
    }
  ],

  // About page photo gallery: [path, caption]
  // Two columns, each listed top to bottom. Tall photos take more room, so to keep the
  // columns about the same length, add new photos to whichever column is shorter.
  gallery: {
    left: [
      ["images/about/league-master.webp", ""],
      ["images/about/eva-kyoto.webp", ""],
      ["images/about/friend-store.webp", ""],
      ["images/about/show-blue.webp", "panchiko · june 3, 2025"],
      ["images/about/show-citizen.png", "citizen · august 25, 2026"],
      ["images/about/show-ilesoniq.webp", "île soniq, montreal · 2026"]
    ],
    right: [
      ["images/about/beach-sitting.webp", ""],
      ["images/about/beach-standing.webp", ""],
      ["images/about/jojo.webp", ""],
      ["images/about/painting.webp", ""],
      ["images/about/friends-mall.webp", ""],
      ["images/about/show-red.webp", "the marías · august 6, 2024"]
    ]
  },

  experience: [
    {
      id: "toyota",
      short: "Toyota Canada",
      org: "Toyota Canada Inc.",
      role: "Product Engineering & Vehicle Safety Intern",
      year: "2026",
      dates: "May – Aug 2026",
      line: "Root-cause analysis on vehicle fire incidents, repair procedures for national recall campaigns, and warranty data reviews to catch early failure trends.",
      points: [
        "Root-cause failure analysis on vehicle fire incidents, looking at thermal and mechanical damage with the product engineering team.",
        "Wrote technical repair procedures for national recall campaigns, used by dealership technicians.",
        "Did hands-on repairs and retrofits on campaign vehicles, and reviewed warranty data for early failure trends."
      ]
    },
    {
      id: "ecocar",
      short: "McMaster EcoCAR",
      org: "McMaster EcoCAR",
      role: "Vehicle Hardware Integration",
      year: "2025 – now",
      dates: "Oct 2025 – now",
      line: "CAD models and GD&T drawings for powertrain integration components, working with the electrical and controls sub-teams.",
      points: [
        "CAD models and GD&T drawings for powertrain integration components.",
        "Work with the electrical and controls sub-teams to meet competition deadlines and requirements."
      ]
    },
    {
      id: "kia",
      short: "Kia Canada",
      org: "Kia Canada",
      role: "Assistant Mechanic",
      year: "2024",
      dates: "Sep 2024 – Feb 2025",
      line: "Brake, belt and fluid service. Inventory analysis that cut waste 18% and raised sales 23%.",
      points: [
        "Brake, belt and fluid service.",
        "Inventory analysis from sales data: waste down 18%, sales up 23%."
      ]
    }
  ],

  skills: [
    { label: "CAD / analysis", items: "NX, SolidWorks, Inventor, Fusion 360, AutoCAD, Ansys, GD&T" },
    { label: "Fabrication", items: "3D printing, laser cutting, machining, CNC, woodworking" },
    { label: "Code", items: "Python, MATLAB" }
  ],

  projects: [
    {
      id: "gripper",
      title: "Dual-Arm Gripper",
      year: "2025",
      context: "Team project",
      summary: "Servo-driven two-arm gripper with a gear drive and elastic-band grip, tied into a Python control and login system.",
      owned: "End-effector design, the fixed-arm pivot change, and the software authentication and integration layer.",
      tags: ["Inventor", "3D printing", "Python", "Servo actuation"],
      stats: [
        ["Actuation", "Servo + gears"],
        ["Grip", "Elastic bands"],
        ["CAD", "Inventor"],
        ["Code", "Python"]
      ],
      points: [
        "Gear-platform friction was stalling the servo. Switched to a fixed-arm pivot to cut weight and friction, and the mechanism ran reliably.",
        "Designed the arms with nubs that hold elastic bands across the jaws, for grip on smooth objects like bottles.",
        "Wrote the authenticate() flow (sessions, input validation, CSV credential checks) and passed user IDs into order processing.",
        "Led assembly, 3D printing and integration testing."
      ],
      images: [
        ["images/projects/Dual-Arm-Gripper-End-Effector/coverarmendeffector.png", "Final gripper"],
        ["images/projects/Dual-Arm-Gripper-End-Effector/armmodel.png", "Arm model in Inventor"],
        ["images/projects/Dual-Arm-Gripper-End-Effector/authenticatecode.png", "authenticate() in Python"]
      ]
    },
    {
      id: "skid-plate",
      title: "Skid Plate",
      year: "2025",
      context: "Course project",
      summary: "Protective skid plate for a 12″ × 8″ × 3″ junction box, optimized for stiffness-to-weight and checked with FEA.",
      owned: "Full design cycle: modelling, optimization, material selection and FEA.",
      tags: ["Inventor", "Ansys", "FEA", "Optimization"],
      stats: [
        ["Safety factor", "4.7"],
        ["Test load", "14,715 N"],
        ["Under mass limit", "58%"],
        ["Under budget", "20%"]
      ],
      points: [
        "Lowered the top mounting face, steepened the slope and added 1″ ribs on a 0.5″ base for stiffness.",
        "Traded off strength, manufacturability and cost to pick the material.",
        "FEA at 14,715 N: no yielding, 4.7 safety factor."
      ],
      images: [
        ["images/projects/skid-plate/Skid0.png", "Final design"],
        ["images/projects/skid-plate/Skid1FEAdisplacement.png", "FEA: displacement"],
        ["images/projects/skid-plate/Skid2FEASafetyFactor.png", "FEA: safety factor"]
      ],
      links: [["Inventor model (.ipt)", "https://drive.google.com/file/d/17prRJN134HrOl3WzbY15fqukNeVjN_fc/view?usp=sharing"]]
    },
    {
      id: "pendulum",
      title: "Chaotic Triple Pendulum",
      year: "2025",
      context: "Personal project",
      summary: "Three-link chaotic pendulum with custom friction joints, designed in Fusion 360 and 3D printed.",
      owned: "Design, build and testing.",
      tags: ["Fusion 360", "3D printing", "Dynamics"],
      stats: [
        ["Links", "3"],
        ["CAD", "Fusion 360"],
        ["Build", "3D printed"]
      ],
      points: [
        "Custom friction joints to control energy loss.",
        "Iterated each arm's centre of mass to keep the motion chaotic and the energy moving between links.",
        "Motion tests matched the model: smooth, continuous chaotic paths."
      ],
      images: [
        ["images/projects/Chaotic-Triple-Pendulum/Image_20260126_222252_189.jpeg", "Printed links"],
        ["images/projects/Chaotic-Triple-Pendulum/Image_20260126_222252_238.jpeg", "Motion tracking during testing"],
        ["images/projects/Chaotic-Triple-Pendulum/Image_20260126_222252_170.jpeg", ""],
        ["images/projects/Chaotic-Triple-Pendulum/Image_20260126_222252_290.jpeg", ""]
      ]
    },
    {
      id: "table",
      title: "Softwood Table",
      year: "2024",
      context: "Course project",
      more: true,
      summary: "Table built to carry over 175% of its required load, with laser-engraved trim and a plexiglass viewport.",
      owned: "Design and build.",
      tags: ["Woodworking", "Laser cutting", "Machining"],
      stats: [["Load capacity", "175%+ of spec"]],
      points: [
        "Machined and joined to tight tolerances for a stiff, durable frame.",
        "Engraved trim and viewport added without giving up stiffness-to-weight."
      ],
      images: [
        ["images/projects/softwood-table/Copy of Desk0.jpeg", ""],
        ["images/projects/softwood-table/Copy of Desk1.jpeg", ""],
        ["images/projects/softwood-table/Copy of Desk2.jpeg", ""],
        ["images/projects/softwood-table/Copy of Desk3.jpeg", ""],
        ["images/projects/softwood-table/Copy of Desk5.jpeg", ""]
      ]
    },
    {
      id: "model-house",
      title: "Model House",
      year: "2023",
      context: "Course project",
      more: true,
      summary: "Ontario Building Code–compliant floor plan, built as a 1:25 foam-core model accurate to ±1 mm.",
      owned: "Floor plan and model.",
      tags: ["AutoCAD", "SketchUp", "Scale modelling"],
      stats: [
        ["Scale", "1:25"],
        ["Accuracy", "±1 mm"]
      ],
      points: [
        "Planned for code egress, occupancy load and safety in AutoCAD and SketchUp.",
        "Used area-utilization analysis to cut wasted floor space."
      ],
      images: [
        ["images/projects/model-house/Model0.jpeg", ""],
        ["images/projects/model-house/Model1.jpeg", ""],
        ["images/projects/model-house/Model2.jpeg", ""],
        ["images/projects/model-house/Model3.jpeg", ""],
        ["images/projects/model-house/Model4.jpeg", ""],
        ["images/projects/model-house/modelhouse.png", "Floor plan"]
      ],
      links: [["AutoCAD drawing (.dwg)", "https://drive.google.com/file/d/1hv8V5zlkEgdj_z_exwjEE_WSytYUtoOQ/view"]]
    }
  ]
};

/** Small shared helpers. */
window.MK = {
  img: (p) => encodeURI(p),
  esc: (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
};
