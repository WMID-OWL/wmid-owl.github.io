(() => {


    "use strict";



    const showcase =

        document.getElementById(
            "finisher-showcase"
        );


    const heading =

        document.getElementById(
            "finisher-heading"
        );


    const fallback =

        document.getElementById(
            "finisher"
        );



    if (
        !showcase
    ) {


        return;

    }



    function cleanText(
        value
    ) {


        return String(
            value || ""
        )
            .trim();

    }



    function createFinisherCard(
        finisher,
        index
    ) {


        const card =

            document.createElement(
                "article"
            );


        card.className =
            "finisher-card";



        const media =

            document.createElement(
                "div"
            );


        media.className =
            "finisher-card-media";



        const showGif = () => {
            const image = new Image();
            image.loading="lazy";
            const original = finisher.gif;
            const fromRepo=original.startsWith("assets/images/finishers/") && !original.includes("..");
            const raw="https://raw.githubusercontent.com/WMID-OWL/wmid-owl.github.io/main/";
            image.src=fromRepo && location.hostname==="wmid-owl.github.io" ? raw+original : original;
            if(fromRepo && image.src!==raw+original) {
                image.onerror=()=>{image.onerror=null;image.src=raw+original};
            }
            image.alt=finisher.name+" finisher";
            media.replaceChildren(image);
        };
        owlPreviews().then(previews=>{
            if (!previews[finisher.gif]) return showGif();
            const clip=document.createElement("video");
            clip.muted=true;clip.loop=true;clip.playsInline=true;clip.controls=true;
            clip.preload="none";clip.src=previews[finisher.gif];
            clip.setAttribute("aria-label",finisher.name);
            clip.onerror=showGif;media.append(clip);
            if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            new IntersectionObserver(([entry])=>{
                if(entry.isIntersecting)clip.play().catch(()=>{});
                else clip.pause();
            }).observe(clip);
        });

        const copy =

            document.createElement(
                "div"
            );


        copy.className =
            "finisher-card-copy";



        const label =

            document.createElement(
                "span"
            );


                label.textContent =

            index === 0

                ? "FINISHER"

                : "SIGNATURE MOVE";


        const name =

            document.createElement(
                "strong"
            );


        name.textContent =
            finisher.name;



        copy.appendChild(
            label
        );


        copy.appendChild(
            name
        );


        card.appendChild(
            media
        );


        card.appendChild(
            copy
        );


        return card;

    }



    async function loadFinisherShowcase() {


        try {


            const parameters =

                new URLSearchParams(
                    window.location.search
                );


            const wrestlerId =

                parameters.get(
                    "id"
                );


            if (
                !wrestlerId
            ) {


                return;

            }



            const response =

                await owlRead("data/wrestlers.json",

                    {
                        cache:
                            "no-store"
                    }

                );


            if (
                !response.ok
            ) {


                throw new Error(

                    "Could not load the wrestler database."

                );

            }



            const wrestlers =

                await response.json();



            const wrestler =

                Array.isArray(
                    wrestlers
                )

                    ? wrestlers.find(

                        item =>

                            String(
                                item.id
                            )

                            ===

                            wrestlerId

                    )

                    : null;



            if (
                !wrestler
            ) {


                return;

            }



            const finishers = [

                {
                    name:

                        cleanText(
                            wrestler.finisher
                        ),

                    gif:

                        cleanText(
                            wrestler.finisherGif
                        )
                },

                {
                    name:

                        cleanText(
                            wrestler.finisher2
                        ),

                    gif:

                        cleanText(
                            wrestler.finisher2Gif
                        )
                }

            ]

                .filter(

                    finisher =>

                        finisher.name

                        &&

                        finisher.gif

                )

                .slice(
                    0,
                    2
                );



            if (
                finishers.length === 0
            ) {


                showcase.hidden =
                    true;


                return;

            }



            showcase.innerHTML =
                "";


            finishers.forEach(

                (
                    finisher,
                    index
                ) => {


                    showcase.appendChild(

                        createFinisherCard(
                            finisher,
                            index
                        )

                    );

                }

            );



            showcase.classList.toggle(

                "finisher-showcase-single",

                finishers.length === 1

            );


            showcase.hidden =
                false;



            if (
                heading
            ) {


                                heading.textContent =

                    finishers.length === 2

                        ? "Finisher & Signature Move"

                        : "Finisher";

            }



            if (
                fallback
            ) {


                fallback.hidden =
                    true;

            }


        }


        catch (
            error
        ) {


            console.error(

                "Could not load finisher showcase:",

                error

            );

        }

    }



    loadFinisherShowcase();


})();
