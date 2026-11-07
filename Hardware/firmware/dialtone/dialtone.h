#ifndef DIALTONE_H
#define DIALTONE_H

class dialtone
{
public:
    void begin();
    void values();

    float complexity;
    float tone;
    float warmth;

    // defining the vars

private:
    const int Complexity = A0;
    const int Tone = A1;
    const int Warmth = A2;

    // these are the values locations that we have the uno board pinned too
};

#endif